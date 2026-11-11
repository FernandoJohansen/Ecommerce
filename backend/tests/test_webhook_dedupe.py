"""Idempotency of processar_webhook_mercadopago through webhook_events (PAY-02).

Seam: processar_webhook_mercadopago(payment_id, event_id). A repeated event_id
must not be processed twice; non-pending rows are ignored.
"""

import os

os.environ.setdefault("SUPABASE_URL", "https://test-project.supabase.co")
os.environ.setdefault("SUPABASE_KEY", "test-service-role-key-for-unit-tests-only")
os.environ.setdefault("ENVIRONMENT", "development")

from unittest.mock import patch

from fastapi import HTTPException

_P = "app.services.payment_service."
_PENDENTE = {
    "status": "pending",
    "metodo": "pix",
    "pedido_id": "p1",
    "detalhes": {},
    "created_at": "2026-01-01T00:00:00+00:00",
}


@patch(_P + "_aplicar_status_mp")
@patch(_P + "mercadopago_client")
@patch(_P + "get_pagamento_by_mp_id")
@patch(_P + "webhook_evento_novo")
def test_dedup_duplicate_event_not_processed(evento, get_row, mp, aplicar):
    from app.services.payment_service import processar_webhook_mercadopago

    evento.return_value = False
    assert processar_webhook_mercadopago("123", event_id="req-1") == {"processados": 0}
    get_row.assert_not_called()
    mp.consultar_pagamento.assert_not_called()
    aplicar.assert_not_called()


@patch(_P + "_aplicar_status_mp")
@patch(_P + "mercadopago_client")
@patch(_P + "get_pagamento_by_mp_id")
@patch(_P + "webhook_evento_novo")
def test_dedup_new_event_processed_once(evento, get_row, mp, aplicar):
    from app.services.payment_service import processar_webhook_mercadopago

    evento.return_value = True
    get_row.return_value = dict(_PENDENTE)
    mp.consultar_pagamento.return_value = {"status": "approved"}
    aplicar.return_value = {**_PENDENTE, "status": "approved"}
    assert processar_webhook_mercadopago("123", event_id="req-1") == {"processados": 1}
    evento.assert_called_once_with("req-1", "mercadopago")
    aplicar.assert_called_once()


@patch(_P + "_aplicar_status_mp")
@patch(_P + "mercadopago_client")
@patch(_P + "get_pagamento_by_mp_id")
@patch(_P + "webhook_evento_novo")
def test_dedup_no_event_id_skips_registry(evento, get_row, mp, aplicar):
    from app.services.payment_service import processar_webhook_mercadopago

    get_row.return_value = dict(_PENDENTE)
    mp.consultar_pagamento.return_value = {"status": "approved"}
    aplicar.return_value = {**_PENDENTE, "status": "approved"}
    assert processar_webhook_mercadopago("123", event_id=None) == {"processados": 1}
    evento.assert_not_called()


@patch(_P + "_aplicar_status_mp")
@patch(_P + "mercadopago_client")
@patch(_P + "get_pagamento_by_mp_id")
@patch(_P + "webhook_evento_novo")
def test_dedup_non_pending_row_ignored(evento, get_row, mp, aplicar):
    from app.services.payment_service import processar_webhook_mercadopago

    evento.return_value = True
    get_row.return_value = {**_PENDENTE, "status": "approved"}
    assert processar_webhook_mercadopago("123", event_id="req-2") == {"processados": 0}
    mp.consultar_pagamento.assert_not_called()
    aplicar.assert_not_called()


@patch(_P + "_aplicar_status_mp")
@patch(_P + "mercadopago_client")
@patch(_P + "get_pagamento_by_mp_id")
@patch(_P + "webhook_evento_novo")
def test_dedup_mp_refetch_failure_returns_zero(evento, get_row, mp, aplicar):
    """Documents current behavior: the event is registered before the re-fetch;
    sincronizar_pagamentos_pendentes recovers the payment later."""
    from app.services.payment_service import processar_webhook_mercadopago

    evento.return_value = True
    get_row.return_value = dict(_PENDENTE)
    mp.consultar_pagamento.side_effect = HTTPException(status_code=502)
    assert processar_webhook_mercadopago("123", event_id="req-3") == {"processados": 0}
    aplicar.assert_not_called()
