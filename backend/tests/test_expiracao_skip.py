"""Expiry sweep rules (D-07, PAY-03).

PEDIDO_EXPIRA_HORAS=1 only expires 'novo' orders with no payable payment:
a vigent PIX (24h), a boleto before its due date (3 days) and a card in
review are skipped; approved payments turn the order 'pago'.
"""

import os

os.environ.setdefault("SUPABASE_URL", "https://test-project.supabase.co")
os.environ.setdefault("SUPABASE_KEY", "test-service-role-key-for-unit-tests-only")
os.environ.setdefault("ENVIRONMENT", "development")

from datetime import datetime, timedelta, timezone
from unittest.mock import patch

_PS = "app.services.payment_service.get_pagamentos_by_pedido"
_EX = "app.services.expiracao_service."


def _iso(delta: timedelta) -> str:
    return (datetime.now(timezone.utc) + delta).isoformat()


def _row(status, metodo, detalhes=None):
    return {
        "status": status,
        "metodo": metodo,
        "pedido_id": "p1",
        "detalhes": detalhes or {},
        "created_at": _iso(timedelta(minutes=-90)),
    }


@patch(_PS)
def test_expir_pix_vigente_blocks(get):
    from app.services.payment_service import bloqueio_para_expiracao

    get.return_value = [_row("pending", "pix", {"expiracao": _iso(timedelta(hours=1))})]
    assert bloqueio_para_expiracao("p1") == "pendente"


@patch(_PS)
def test_expir_pix_vencido_allows(get):
    from app.services.payment_service import bloqueio_para_expiracao

    get.return_value = [_row("pending", "pix", {"expiracao": _iso(timedelta(hours=-1))})]
    assert bloqueio_para_expiracao("p1") is None


@patch(_PS)
def test_expir_boleto_antes_vencimento_blocks(get):
    from app.services.payment_service import bloqueio_para_expiracao

    get.return_value = [_row("pending", "boleto", {"boleto_vencimento": _iso(timedelta(days=2))})]
    assert bloqueio_para_expiracao("p1") == "pendente"


@patch(_PS)
def test_expir_boleto_vencido_allows(get):
    from app.services.payment_service import bloqueio_para_expiracao

    get.return_value = [_row("pending", "boleto", {"boleto_vencimento": _iso(timedelta(days=-1))})]
    assert bloqueio_para_expiracao("p1") is None


@patch(_PS)
def test_expir_cartao_in_process_blocks(get):
    from app.services.payment_service import bloqueio_para_expiracao

    get.return_value = [_row("in_process", "cartao")]
    assert bloqueio_para_expiracao("p1") == "pendente"


@patch(_PS)
def test_expir_cartao_rejected_allows(get):
    from app.services.payment_service import bloqueio_para_expiracao

    get.return_value = [_row("rejected", "cartao")]
    assert bloqueio_para_expiracao("p1") is None


@patch(_PS)
def test_expir_approved_wins_over_rejected(get):
    from app.services.payment_service import bloqueio_para_expiracao

    get.return_value = [_row("rejected", "cartao"), _row("approved", "pix")]
    assert bloqueio_para_expiracao("p1") == "aprovado"


@patch(_PS)
def test_expir_no_payments_allows(get):
    from app.services.payment_service import bloqueio_para_expiracao

    get.return_value = []
    assert bloqueio_para_expiracao("p1") is None


@patch(_EX + "_devolver_estoque")
@patch(_EX + "update_pedido_se_status")
@patch(_EX + "bloqueio_para_expiracao")
@patch(_EX + "get_pedidos_novos_antes")
def test_expir_sweep_pays_skips_and_expires(get_novos, bloqueio, update, devolver):
    from app.services.expiracao_service import expirar_pedidos_nao_pagos

    itens_c = [{"produto": "x", "quantidade": 2}]
    get_novos.return_value = [
        {"id": "a", "itens": []},
        {"id": "b", "itens": []},
        {"id": "c", "itens": itens_c},
    ]
    bloqueio.side_effect = lambda pid: {"a": "aprovado", "b": "pendente", "c": None}[pid]
    update.return_value = True

    assert expirar_pedidos_nao_pagos() == 1
    update.assert_any_call("a", "novo", {"status": "pago"})
    update.assert_any_call("c", "novo", {"status": "expirado"})
    assert update.call_count == 2
    devolver.assert_called_once_with(itens_c)


@patch(_EX + "_devolver_estoque")
@patch(_EX + "update_pedido_se_status")
@patch(_EX + "bloqueio_para_expiracao")
@patch(_EX + "get_pedidos_novos_antes")
def test_expir_sweep_concurrent_change_keeps_stock(get_novos, bloqueio, update, devolver):
    from app.services.expiracao_service import expirar_pedidos_nao_pagos

    get_novos.return_value = [{"id": "c", "itens": [{"produto": "x", "quantidade": 1}]}]
    bloqueio.return_value = None
    update.return_value = False

    assert expirar_pedidos_nao_pagos() == 0
    devolver.assert_not_called()


@patch(_EX + "update_pedido_se_status")
@patch(_EX + "bloqueio_para_expiracao")
@patch(_EX + "get_pedidos_novos_antes")
def test_expir_sweep_cutoff_is_one_hour(get_novos, bloqueio, update, monkeypatch):
    import app.services.expiracao_service as svc

    monkeypatch.setattr(svc, "PEDIDO_EXPIRA_HORAS", 1)
    get_novos.return_value = []
    svc.expirar_pedidos_nao_pagos()

    cutoff = datetime.fromisoformat(get_novos.call_args.args[0])
    esperado = datetime.now(timezone.utc) - timedelta(hours=1)
    assert abs((cutoff - esperado).total_seconds()) < 60
