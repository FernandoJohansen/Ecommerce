# Phase 11: payments-go-live - Pattern Map

**Mapped:** 2026-11-10
**Files analyzed:** 7
**Analogs found:** 6 / 7 (mostly config/docs; no production code change required)

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match Quality |
|---|---|---|---|---|
| `backend/tests/test_webhook_failclosed.py` (new) | test | request-response | `backend/tests/test_webhook_hmac.py` | exact |
| `backend/tests/test_webhook_dedupe.py` (new, or in same file) | test | event-driven | `backend/tests/test_order_state_machine.py` (patch style) | role-match |
| `backend/tests/test_expiracao_skip.py` (new) | test | batch | `backend/tests/test_order_state_machine.py` | role-match |
| `.github/workflows/deploy-frontend.yml` (optional guard) | config | CI | same file, "Fail if VITE_API_URL is missing" step | exact |
| webhook verification script (curl checklist, optional `backend/scripts/verify_webhook.py`) | utility | request-response | `backend/scripts/conceder_admin.py` | partial |
| `docs/DEPLOY.md` Fase 3 (~line 171-188) | docs | n/a | itself | n/a |
| `.planning/ROADMAP.md` line 105 | docs | n/a | itself | n/a |

Docs edits: ROADMAP.md:105 "expire after 24h" -> "expire after 1h (orders with no payment started)". DEPLOY.md line ~188 "24h ... (`PEDIDO_EXPIRA_HORAS`)" -> 1h, mention PIX 24h / boleto 3d exceptions, add explicit `PEDIDO_EXPIRA_HORAS=1` on Render.

## Pattern Assignments

### `backend/tests/test_webhook_failclosed.py` (test, request-response)

**Analog:** `backend/tests/test_webhook_hmac.py`. conftest.py sets `SUPABASE_*` env defaults before app imports; import app modules inside tests/fixtures.

**Monkeypatch config pattern** (hmac test lines 45-51): config constants are module globals in `app.api.v1.payments`, so patch them there:
```python
@pytest.fixture(autouse=True)
def _disable_ts_check(monkeypatch):
    import app.api.v1.payments as mod
    monkeypatch.setattr(mod, "MERCADO_PAGO_WEBHOOK_TOLERANCIA_SEGUNDOS", 0)
    monkeypatch.setattr(mod, "MERCADO_PAGO_WEBHOOK_SECRET", _SECRET)
```

**Mock request pattern** (lines 33-36):
```python
req = MagicMock()
req.headers.get.side_effect = lambda key, default=None: headers.get(key, default)
```

**Branches under test** (`app/api/v1/payments.py:143-165`): `post_webhook_mercadopago(request, body)`.
- secret set -> `_validar_assinatura_mp` (401 on bad)
- no secret and `WEBHOOK_REQUIRE_SIGNATURE=True` -> `HTTPException(503)`
- no secret and `WEBHOOK_REQUIRE_SIGNATURE=False` -> proceeds (patch `mod.processar_webhook_mercadopago` and assert called / returns `{"processados": 0}` when `tipo != "payment"`).

Call the handler directly (it is decorated with slowapi `@limiter.limit`, which needs a real Starlette Request, so prefer `TestClient` on `app.main:app` or call `post_webhook_mercadopago.__wrapped__` if available). Error assertion style:
```python
with pytest.raises(HTTPException) as exc:
    ...
assert exc.value.status_code == 503
```
Stale ts -> 401 "expirada": set tolerance > 0 and use `_TS="1700000000"`.

---

### Dedupe test (test, event-driven)

**Target:** `app/services/payment_service.py:548-570` `processar_webhook_mercadopago(payment_id, event_id)`. `webhook_evento_novo` is imported into the service namespace (line 27), so patch it there.

**Patch decorator style** (analog `test_order_state_machine.py` lines 7-13, 61: `unittest.mock.patch` stacked decorators, bottom decorator = first arg):
```python
from unittest.mock import patch

@patch("app.services.payment_service.get_pagamento_by_mp_id")
@patch("app.services.payment_service.webhook_evento_novo", return_value=False)
def test_duplicate_event_not_processed(mock_novo, mock_get):
    from app.services.payment_service import processar_webhook_mercadopago
    assert processar_webhook_mercadopago("123", event_id="req-1") == {"processados": 0}
    mock_get.assert_not_called()
```
Also test: new event + pending row + `mercadopago_client.consultar_pagamento` patched + `_aplicar_status_mp` patched -> `{"processados": 1}`; no `event_id` -> `webhook_evento_novo` not called; MP lookup raising `HTTPException` -> `{"processados": 0}` (documents the optional edge in RESEARCH: event is registered before re-fetch).

---

### Expiry-skip test (test, batch)

**Targets:** `app/services/payment_service.py:535-545` `bloqueio_para_expiracao` and `app/services/expiracao_service.py:32-51` `expirar_pedidos_nao_pagos`. Check `test_order_state_machine.py` first to avoid duplication.

Row shape used by helpers (`_cobranca_vigente` 102-112, `_boleto_vigente` 407-416, `_situacao` 255-265): `{"status": "pending"|"approved"|..., "metodo": "pix"|"boleto"|"cartao", "detalhes": {"expiracao": iso | "boleto_vencimento": iso}, "created_at": iso}`.

```python
@patch("app.services.payment_service.get_pagamentos_by_pedido")
def test_pix_vigente_blocks(mock_get):
    future = (datetime.now(timezone.utc) + timedelta(hours=1)).isoformat()
    mock_get.return_value = [{"status": "pending", "metodo": "pix", "detalhes": {"expiracao": future}, "created_at": "2026-01-01T00:00:00Z"}]
    assert bloqueio_para_expiracao("p1") == "pendente"
```
Cases: approved -> `"aprovado"`; boleto before due -> `"pendente"`; boleto past due / PIX past expiracao / rejected / no payments -> `None`.

Sweep test: patch in `app.services.expiracao_service`: `get_pedidos_novos_antes`, `bloqueio_para_expiracao`, `update_pedido_se_status`, `_devolver_estoque`. Assert aprovado -> `update_pedido_se_status("id","novo",{"status":"pago"})` and no expire; pendente -> no update, count 0; None -> `{"status":"expirado"}` + `_devolver_estoque` called, returns 1.

---

### `.github/workflows/deploy-frontend.yml` (optional CI guard, config)

**Analog:** existing step at lines ~85-90 of the same file. Copy this shape, insert before the "Build" step (e.g. fail if `vars.VITE_MERCADO_PAGO_PUBLIC_KEY == ''`, since the card Brick is unavailable without it):
```yaml
      - name: Fail if VITE_API_URL is missing
        if: ${{ vars.VITE_API_URL == '' }}
        run: |
          echo "::error::Configure a variável de repositório VITE_API_URL (...)"
          exit 1
```
Messages are in Portuguese; `::error::` annotation then `exit 1`. The public key is already passed to Build at `env: VITE_MERCADO_PAGO_PUBLIC_KEY: ${{ vars.VITE_MERCADO_PAGO_PUBLIC_KEY }}`. Note: keep `workers_dev: false` in wrangler.jsonc and curl the site after deploy (project memory).

---

### Webhook verification script (utility, request-response)

Per RESEARCH lines ~120-125 this is a curl checklist (no signature -> 401; `x-signature: ts=1,v1=deadbeef` + `x-request-id: x` -> 401). Prefer placing it in `docs/DEPLOY.md` Fase 3. If a script is wanted, `backend/scripts/conceder_admin.py` is the only analog (standalone admin helper run via `uv run`); use stdlib `urllib`/`httpx` and print the status codes. Endpoint: `POST {API}/api/pagamento/webhook/mercadopago?type=payment&data.id=123` (confirm prefix in `payments.py` router).

## Shared Patterns

### Test conventions
**Source:** `backend/tests/conftest.py`, `test_webhook_hmac.py`
- Module docstring naming the seam under test; import the SUT inside each test (env must be set first); `pytest.raises(HTTPException)` plus `exc.value.status_code`; monkeypatch module globals, never real Supabase or MP.
- Run: `cd backend && uv run pytest tests/test_webhook_hmac.py tests/test_order_state_machine.py -q`.

### Fail-closed webhook (reference behaviour, do not change)
**Source:** `app/api/v1/payments.py:150-162` (excerpt above in the failclosed section): 401 on missing/invalid/stale signature, 503 when secret absent and `WEBHOOK_REQUIRE_SIGNATURE`.

## No Analog Found

| File | Role | Reason |
|---|---|---|
| HTTP-level webhook script | utility | No existing script hits the deployed API; only `conceder_admin.py` (DB admin helper) exists |

## Metadata

**Analog search scope:** `backend/tests`, `backend/app/{api/v1,services}`, `backend/scripts`, `.github/workflows`, `docs/DEPLOY.md`
**Files scanned:** ~12
**Pattern extraction date:** 2026-11-10
