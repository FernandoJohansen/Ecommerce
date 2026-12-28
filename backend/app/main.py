import asyncio
import logging
from contextlib import asynccontextmanager

from fastapi import APIRouter, FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from postgrest.exceptions import APIError
from slowapi.errors import RateLimitExceeded

from app.api.v1 import (
    audit,
    auth,
    avaliacoes,
    cart,
    categories,
    frete,
    orders,
    payments,
    politicas,
    products,
    users,
    visitas,
)
from app.core.bodylimit import BodySizeLimitMiddleware
from app.core.config import (
    ALLOWED_ORIGINS,
    ENABLE_API_DOCS,
    MERCADO_PAGO_ENABLED,
    MERCADO_PAGO_WEBHOOK_SECRET,
    WEBHOOK_REQUIRE_SIGNATURE,
)
from app.core.database import supabase
from app.core.ratelimit import limiter, rate_limit_handler
from app.core.securityheaders import SecurityHeadersMiddleware
from app.services import melhorenvio_client, mercadopago_client
from app.services.email_service import close_client as close_email_client
from app.services.expiracao_service import expirar_pedidos_nao_pagos
from app.services.payment_service import sincronizar_pagamentos_pendentes

logger = logging.getLogger(__name__)

EXPIRACAO_INTERVALO_SEGUNDOS = 900
SINCRONIZACAO_INTERVALO_SEGUNDOS = 3600
ANONIMIZACAO_INTERVALO_SEGUNDOS = 86400


async def _expirar_pedidos_loop() -> None:
    while True:
        try:
            await asyncio.to_thread(expirar_pedidos_nao_pagos)
        except Exception:
            logger.exception("Falha na varredura de pedidos expirados")
        await asyncio.sleep(EXPIRACAO_INTERVALO_SEGUNDOS)


async def _sincronizar_pagamentos_loop() -> None:
    """Fallback poll: reconcile pending payments that may have missed webhooks."""
    await asyncio.sleep(300)  # initial delay to let the app warm up
    while True:
        try:
            await asyncio.to_thread(sincronizar_pagamentos_pendentes)
        except Exception:
            logger.exception("Falha na sincronização de pagamentos pendentes")
        await asyncio.sleep(SINCRONIZACAO_INTERVALO_SEGUNDOS)


async def _anonimizar_dados_loop() -> None:
    """LGPD: anonymize personal data in orders older than 5 years."""
    await asyncio.sleep(600)
    while True:
        try:
            await asyncio.to_thread(_anonimizar_pedidos_antigos)
        except Exception:
            logger.exception("Falha na anonimização de dados LGPD")
        await asyncio.sleep(ANONIMIZACAO_INTERVALO_SEGUNDOS)


_PAGAMENTO_CAMPOS_PII = ("email_pagador", "ip_origem")
_PAGAMENTO_LOTE = 200


def _anonimizar_pedidos_antigos() -> None:
    """Varredura LGPD diária. Cada passo deriva o que falta limpar do estado
    persistido no banco (não dos IDs desta passada), então é idempotente: se
    um passo falhar, os outros rodam e a próxima passada retoma de onde parou.
    """
    from datetime import datetime, timedelta, timezone

    from app.core.database import supabase

    agora = datetime.now(timezone.utc)
    cutoff = (agora - timedelta(days=5 * 365)).isoformat()

    passos = (
        ("pedidos", lambda: _anonimizar_pedidos(supabase, cutoff, agora.isoformat())),
        ("pagamentos", lambda: _limpar_pii_pagamentos_anonimizados(supabase)),
        ("audit_log", lambda: _anonimizar_audit_log_antigo(supabase, cutoff)),
    )
    for nome, passo in passos:
        try:
            passo()
        except Exception:
            logger.exception("LGPD: falha no passo de anonimização de %s", nome)


def _anonimizar_pedidos(supabase, cutoff: str, agora_iso: str) -> None:
    from app.core.lgpd import CAMPOS_ANONIMIZAR_PEDIDOS

    campos = {**CAMPOS_ANONIMIZAR_PEDIDOS, "anonymized_at": agora_iso}
    result = (
        supabase.table("pedidos")
        .update(campos)
        .lt("created_at", cutoff)
        .is_("anonymized_at", "null")
        .execute()
    )
    count = len(result.data or [])
    if count:
        logger.info("LGPD: anonimizados %d pedido(s) com mais de 5 anos", count)


def _limpar_pii_pagamentos_anonimizados(supabase) -> None:
    """Remove email_pagador/ip_origem de pagamentos.detalhes de TODO pedido já
    anonimizado (anonymized_at preenchido — pela varredura de 5 anos ou pela
    exclusão de conta), em lotes. Só toca nos campos identificadores,
    preservando os dados técnicos do pagamento. Uma linha limpa deixa de casar
    com o filtro, então o laço termina e passadas seguintes não refazem nada.
    """
    filtro_pii = ",".join(f"detalhes->>{k}.not.is.null" for k in _PAGAMENTO_CAMPOS_PII)
    total = 0
    while True:
        pags = (
            supabase.table("pagamentos")
            .select("id, detalhes, pedidos!inner(anonymized_at)")
            .not_.is_("pedidos.anonymized_at", "null")
            .or_(filtro_pii)
            .limit(_PAGAMENTO_LOTE)
            .execute()
        )
        lote = pags.data or []
        limpos = 0
        for pag in lote:
            detalhes = dict(pag.get("detalhes") or {})
            if not any(k in detalhes for k in _PAGAMENTO_CAMPOS_PII):
                continue
            for k in _PAGAMENTO_CAMPOS_PII:
                detalhes.pop(k, None)
            supabase.table("pagamentos").update({"detalhes": detalhes}).eq("id", pag["id"]).execute()
            limpos += 1
        total += limpos
        # Lote incompleto = acabou; lote sem nenhuma limpeza = nada progrediria
        # (evita laço infinito se o filtro e o dict discordarem).
        if len(lote) < _PAGAMENTO_LOTE or limpos == 0:
            break
    if total:
        logger.info("LGPD: removida PII de %d pagamento(s) de pedidos anonimizados", total)


def _anonimizar_audit_log_antigo(supabase, cutoff: str) -> None:
    """Zera audit_log.detalhes dos registros "pedido.excluir" com mais de 5 anos.

    Esses registros guardam nome_cliente de pedidos que já foram excluídos de
    `pedidos` — por isso o filtro é pela idade do próprio registro de
    auditoria, não pelos pedidos anonimizados nesta passada (que nunca
    incluiriam pedidos excluídos). Roda em toda passada e é idempotente:
    registros já zerados não casam com o filtro `detalhes IS NOT NULL`.
    """
    result = (
        supabase.table("audit_log")
        .update({"detalhes": None})
        .eq("acao", "pedido.excluir")
        .lt("created_at", cutoff)
        .not_.is_("detalhes", "null")
        .execute()
    )
    count = len(result.data or [])
    if count:
        logger.info("LGPD: anonimizados %d registro(s) de auditoria com mais de 5 anos", count)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    if MERCADO_PAGO_ENABLED and not MERCADO_PAGO_WEBHOOK_SECRET:
        if WEBHOOK_REQUIRE_SIGNATURE:
            logger.warning(
                "MERCADO_PAGO_WEBHOOK_SECRET não configurado e "
                "WEBHOOK_REQUIRE_SIGNATURE=true: o webhook do Mercado Pago vai "
                "RECUSAR (503) todas as notificações até o secret ser definido "
                "no painel de Webhooks do MP."
            )
        else:
            logger.warning(
                "MERCADO_PAGO_WEBHOOK_SECRET não configurado: o webhook do Mercado "
                "Pago aceita chamadas sem assinatura (o status é sempre reconferido "
                "no MP, mas configure o secret no painel de Webhooks e ligue "
                "WEBHOOK_REQUIRE_SIGNATURE=true em produção — ver PENDENCIAS.txt, "
                "Sprint 6b passo 4)."
            )
    # Sem PSP configurado nenhum pedido novo é aceito (503 em POST /pedidos e
    # /carrinho/finalizar, exigir_compras_online), então não há o que expirar
    # nem sincronizar.
    psp_ativo = MERCADO_PAGO_ENABLED
    tasks = []
    if psp_ativo:
        tasks.append(asyncio.create_task(_expirar_pedidos_loop()))
        tasks.append(asyncio.create_task(_sincronizar_pagamentos_loop()))
    tasks.append(asyncio.create_task(_anonimizar_dados_loop()))
    yield
    for task in tasks:
        task.cancel()
    mercadopago_client.close_client()
    melhorenvio_client.close_client()
    close_email_client()


# Docs interativas só quando ENABLE_API_DOCS=true (dev). Em produção ficam
# desligadas para não expor a superfície da API sem autenticação.
app = FastAPI(
    title="Carolina Viapiana API",
    lifespan=lifespan,
    docs_url="/docs" if ENABLE_API_DOCS else None,
    redoc_url="/redoc" if ENABLE_API_DOCS else None,
    openapi_url="/openapi.json" if ENABLE_API_DOCS else None,
)

app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, rate_limit_handler)


# Erros do PostgREST que são culpa da requisição, não do banco: mapeados para
# 4xx em vez de 503 para não confundir o cliente (nem lógica de retry).
_POSTGREST_ERROS_CLIENTE: dict[str, tuple[int, str]] = {
    "22P02": (404, "Não encontrado"),  # UUID/valor malformado no path
    "PGRST116": (404, "Não encontrado"),  # .single() sem linha
    "23505": (409, "Registro duplicado"),  # unique_violation
    "23503": (400, "Requisição inválida"),  # foreign_key_violation
    "23502": (400, "Requisição inválida"),  # not_null_violation
    "23514": (400, "Requisição inválida"),  # check_violation
    "22001": (400, "Requisição inválida"),  # string_data_right_truncation
}


# Registrado para a classe concreta (não para Exception): assim passa pelo
# ExceptionMiddleware, que fica DENTRO do CORS/SecurityHeaders — a resposta
# sai com Access-Control-Allow-Origin e o browser consegue ler o erro.
@app.exception_handler(APIError)
async def _supabase_api_error_handler(request: Request, exc: APIError) -> JSONResponse:
    mapeado = _POSTGREST_ERROS_CLIENTE.get(exc.code or "")
    if mapeado is not None:
        status_code, detail = mapeado
        logger.info(
            "Supabase APIError %s em %s %s -> %d", exc.code, request.method, request.url.path, status_code
        )
        return JSONResponse(status_code=status_code, content={"detail": detail})
    logger.warning(
        "Supabase APIError %s em %s %s: %s", exc.code, request.method, request.url.path, exc.message
    )
    return JSONResponse(status_code=503, content={"detail": "Serviço temporariamente indisponível"})


# add_middleware empilha de dentro para fora: a última chamada fica na camada
# mais externa. Ordem desejada: SecurityHeaders > CORS > BodySizeLimit.
# CORS mais externo que BodySizeLimit garante que o 413 chegue com CORS headers.
app.add_middleware(BodySizeLimitMiddleware)
app.add_middleware(CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_methods=["GET", "POST", "PATCH", "PUT", "DELETE"],
    allow_headers=["Content-Type", "Authorization", "X-Payment-Token"],
)
app.add_middleware(SecurityHeadersMiddleware)

api_router = APIRouter(prefix="/api")
api_router.include_router(products.router)
api_router.include_router(avaliacoes.router)
api_router.include_router(orders.router)
api_router.include_router(categories.router)
api_router.include_router(auth.router)
api_router.include_router(cart.router)
api_router.include_router(payments.router)
api_router.include_router(users.router)
api_router.include_router(frete.router)
api_router.include_router(audit.router)
api_router.include_router(politicas.router)
api_router.include_router(visitas.router)

app.include_router(api_router)


@app.get("/")
async def health():
    return {"status": "ok"}


@app.get("/health/db")
@limiter.limit("30/minute")
def health_db(request: Request):
    try:
        supabase.table("aromas").select("id").limit(1).execute()
    except Exception:
        logger.warning("health/db falhou", exc_info=True)
        return JSONResponse(status_code=503, content={"status": "error"})
    return {"status": "ok"}
