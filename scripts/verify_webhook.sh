#!/usr/bin/env bash
# Verifica em produção a assinatura do webhook do Mercado Pago (PAY-02).
#
# Uso:  scripts/verify_webhook.sh <API_URL> [--replay]
#   API_URL   ex.: https://ecommerce-vdmm.onrender.com
#   --replay  envia um evento corretamente assinado duas vezes (exige
#             MP_WEBHOOK_SECRET); no log do Render deve aparecer um
#             "webhook.received" seguido de um "webhook.duplicate".
#
# Variáveis de ambiente:
#   MP_WEBHOOK_SECRET   assinatura secreta do webhook (obrigatória só para
#                       --replay e para o teste de assinatura vencida). Nunca é
#                       impressa nem passada em argv; exporte num terminal
#                       separado, jamais cole em chat.
#   MP_VERIFY_DATA_ID   data.id do evento do --replay (padrão: verify-<epoch>)
#
# Verificações:
#   1. POST sem assinatura -> 401 (503 = secret ausente no Render)
#   2. POST com assinatura inválida -> 401
#   3. (com secret) POST assinado com ts antigo -> 401 (tolerância de 300 s)
#   4. (--replay) mesmo POST assinado duas vezes -> 200 e 200
#
# Atenção: --replay grava uma linha em webhook_events com o event id impresso
# (limpeza na Fase 16); o data.id é desconhecido, então nenhum pedido muda.
#
# Saída: 0 se tudo OK, 1 se houve falhas, 2 em uso incorreto.

set -euo pipefail

usage() {
  echo "Uso: scripts/verify_webhook.sh <API_URL> [--replay]"
}

if [ "$#" -lt 1 ] || [ "${1:-}" = "-h" ] || [ "${1:-}" = "--help" ]; then
  usage
  exit 2
fi

API="${1%/}"
REPLAY=0
if [ "$#" -ge 2 ]; then
  if [ "$2" = "--replay" ]; then
    REPLAY=1
  else
    usage
    exit 2
  fi
fi

SECRET="${MP_WEBHOOK_SECRET:-}"
if [ "$REPLAY" -eq 1 ] && [ -z "$SECRET" ]; then
  echo "Defina MP_WEBHOOK_SECRET para usar --replay."
  exit 2
fi

FALHAS=0
ok() { echo "OK: $1"; }
fail() {
  echo "FAIL: $1"
  FALHAS=$((FALHAS + 1))
}

TMP="$(mktemp)"
trap 'rm -f "$TMP"' EXIT

EPOCH="$(date +%s)"
NOW_MS=$((EPOCH * 1000))

# post <data_id> <x-signature ou vazio> <x-request-id ou vazio>
# Imprime o status HTTP (000 se o curl falhar).
post() {
  local data_id="$1" sig="$2" rid="$3"
  local args=(-s -o "$TMP" -w "%{http_code}" --max-time 90 -X POST
    -H "content-type: application/json")
  if [ -n "$sig" ]; then args+=(-H "x-signature: $sig"); fi
  if [ -n "$rid" ]; then args+=(-H "x-request-id: $rid"); fi
  curl "${args[@]}" -d '{}' \
    "$API/api/pagamento/webhook/mercadopago?type=payment&data.id=$data_id" \
    2>/dev/null || echo "000"
}

# assinar <data_id> <request_id> <ts> -> v1 (segredo lido do ambiente)
assinar() {
  python3 -I -c '
import hmac, hashlib, os, sys
secret = os.environ["MP_WEBHOOK_SECRET"].encode()
data_id, rid, ts = sys.argv[1:4]
manifest = "id:%s;request-id:%s;ts:%s;" % (data_id, rid, ts)
print(hmac.new(secret, manifest.encode(), hashlib.sha256).hexdigest())
' "$1" "$2" "$3"
}

# 1. Sem assinatura
code="$(post "verify-$EPOCH" "" "")"
if [ "$code" = "401" ]; then
  ok "webhook sem assinatura retorna 401"
elif [ "$code" = "503" ]; then
  fail "503: MERCADO_PAGO_WEBHOOK_SECRET ausente no Render"
else
  fail "webhook sem assinatura retornou $code (esperado 401): $(head -c 200 "$TMP")"
fi

# 2. Assinatura inválida
code="$(post "verify-$EPOCH" "ts=$NOW_MS,v1=deadbeef" "verify-bad-$EPOCH")"
if [ "$code" = "401" ]; then
  ok "webhook com assinatura inválida retorna 401"
else
  fail "assinatura inválida retornou $code (esperado 401): $(head -c 200 "$TMP")"
fi

# 3. Assinatura correta, porém vencida
if [ -n "$SECRET" ]; then
  OLD_TS=1700000000000
  RID="verify-stale-$EPOCH"
  V1="$(assinar "verify-$EPOCH" "$RID" "$OLD_TS")"
  code="$(post "verify-$EPOCH" "ts=$OLD_TS,v1=$V1" "$RID")"
  if [ "$code" = "401" ]; then
    ok "webhook assinado com ts vencido retorna 401"
  else
    fail "ts vencido retornou $code (esperado 401): $(head -c 200 "$TMP")"
  fi
fi

# 4. Replay
if [ "$REPLAY" -eq 1 ]; then
  DATA_ID="${MP_VERIFY_DATA_ID:-verify-$EPOCH}"
  DATA_ID="$(printf '%s' "$DATA_ID" | tr '[:upper:]' '[:lower:]')"
  RID="verify-replay-$EPOCH"
  TS=$(($(date +%s) * 1000))
  V1="$(assinar "$DATA_ID" "$RID" "$TS")"
  for n in 1 2; do
    code="$(post "$DATA_ID" "ts=$TS,v1=$V1" "$RID")"
    if [ "$code" = "200" ]; then
      ok "replay $n/2 retornou 200"
    else
      fail "replay $n/2 retornou $code (esperado 200): $(head -c 200 "$TMP")"
    fi
  done
  echo "Confira no log do Render, nesta ordem:"
  echo "  webhook.received provider=mercadopago event_id=$RID"
  echo "  webhook.duplicate provider=mercadopago event_id=$RID"
fi

if [ "$FALHAS" -eq 0 ]; then
  echo "verify_webhook OK"
  exit 0
fi
echo "verify_webhook: $FALHAS falha(s)"
exit 1
