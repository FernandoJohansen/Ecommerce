"""Webhook fail-closed behavior of post_webhook_mercadopago (D-05, PAY-02).

Seam: POST /api/pagamento/webhook/mercadopago. Without a secret and with
WEBHOOK_REQUIRE_SIGNATURE=true the route answers 503; with a secret, missing,
wrong or stale signatures answer 401 and the processor is never called.
Signatures are built independently here, mirroring what Mercado Pago sends.
"""

import os

os.environ.setdefault("SUPABASE_URL", "https://test-project.supabase.co")
os.environ.setdefault("SUPABASE_KEY", "test-service-role-key-for-unit-tests-only")
os.environ.setdefault("ENVIRONMENT", "development")

import hashlib
import hmac
import time
from unittest.mock import MagicMock

import pytest
from fastapi.testclient import TestClient

from app.core.ratelimit import limiter
from app.main import app

client = TestClient(app)

_SECRET = "fake-webhook-secret-for-tests"
_URL = "/api/pagamento/webhook/mercadopago?type=payment&data.id=123"


@pytest.fixture(autouse=True)
def _reset_limiter():
    limiter.reset()
    yield
    limiter.reset()


@pytest.fixture
def mod(monkeypatch):
    import app.api.v1.payments as m

    monkeypatch.setattr(m, "MERCADO_PAGO_WEBHOOK_TOLERANCIA_SEGUNDOS", 300)
    proc = MagicMock(return_value={"processados": 1})
    monkeypatch.setattr(m, "processar_webhook_mercadopago", proc)
    return m, proc


def _assinar(ts: str, request_id: str | None = None, data_id: str = "123") -> str:
    manifesto = f"id:{data_id};"
    if request_id:
        manifesto += f"request-id:{request_id};"
    manifesto += f"ts:{ts};"
    v1 = hmac.new(_SECRET.encode(), manifesto.encode(), hashlib.sha256).hexdigest()
    return f"ts={ts},v1={v1}"


def test_failclosed_no_secret_required_returns_503(monkeypatch, mod):
    m, proc = mod
    monkeypatch.setattr(m, "MERCADO_PAGO_WEBHOOK_SECRET", "")
    monkeypatch.setattr(m, "WEBHOOK_REQUIRE_SIGNATURE", True)
    r = client.post(_URL)
    assert r.status_code == 503
    proc.assert_not_called()


def test_failclosed_no_secret_not_required_non_payment_ok(monkeypatch, mod):
    m, proc = mod
    monkeypatch.setattr(m, "MERCADO_PAGO_WEBHOOK_SECRET", "")
    monkeypatch.setattr(m, "WEBHOOK_REQUIRE_SIGNATURE", False)
    r = client.post("/api/pagamento/webhook/mercadopago?type=test&data.id=123")
    assert r.status_code == 200
    assert r.json() == {"processados": 0}
    proc.assert_not_called()


def test_failclosed_missing_signature_returns_401(monkeypatch, mod):
    m, proc = mod
    monkeypatch.setattr(m, "MERCADO_PAGO_WEBHOOK_SECRET", _SECRET)
    monkeypatch.setattr(m, "WEBHOOK_REQUIRE_SIGNATURE", True)
    r = client.post(_URL)
    assert r.status_code == 401
    proc.assert_not_called()


def test_failclosed_wrong_v1_returns_401(monkeypatch, mod):
    m, proc = mod
    monkeypatch.setattr(m, "MERCADO_PAGO_WEBHOOK_SECRET", _SECRET)
    monkeypatch.setattr(m, "WEBHOOK_REQUIRE_SIGNATURE", True)
    ts = str(int(time.time() * 1000))
    r = client.post(_URL, headers={"x-signature": f"ts={ts},v1=deadbeef"})
    assert r.status_code == 401
    proc.assert_not_called()


def test_failclosed_stale_ts_returns_401(monkeypatch, mod):
    m, proc = mod
    monkeypatch.setattr(m, "MERCADO_PAGO_WEBHOOK_SECRET", _SECRET)
    monkeypatch.setattr(m, "WEBHOOK_REQUIRE_SIGNATURE", True)
    r = client.post(_URL, headers={"x-signature": _assinar("1700000000")})
    assert r.status_code == 401
    proc.assert_not_called()


def test_failclosed_valid_signature_processes_once(monkeypatch, mod):
    m, proc = mod
    monkeypatch.setattr(m, "MERCADO_PAGO_WEBHOOK_SECRET", _SECRET)
    monkeypatch.setattr(m, "WEBHOOK_REQUIRE_SIGNATURE", True)
    ts = str(int(time.time() * 1000))
    r = client.post(
        _URL,
        headers={"x-signature": _assinar(ts, "req-abc"), "x-request-id": "req-abc"},
    )
    assert r.status_code == 200
    proc.assert_called_once_with("123", event_id="req-abc")
