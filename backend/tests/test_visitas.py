"""Contador de visitas: público só grava totais; o resumo é só do admin."""

import os

os.environ.setdefault("SUPABASE_URL", "https://test-project.supabase.co")
os.environ.setdefault("SUPABASE_KEY", "test-service-role-key-for-unit-tests-only")
os.environ.setdefault("ENVIRONMENT", "development")

from types import SimpleNamespace
from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient

from app.api.v1.visitas import normalizar_caminho
from app.core.ratelimit import limiter
from app.dependencies.auth import get_admin_user
from app.main import app

client = TestClient(app)


@pytest.fixture(autouse=True)
def _reset():
    limiter.reset()
    yield
    limiter.reset()
    app.dependency_overrides.pop(get_admin_user, None)


@pytest.mark.parametrize(
    "caminho,esperado",
    [
        ("/", "/"),
        ("/produtos/", "/produtos"),
        ("/produto/car-spray", "/produto/car-spray"),
        ("/pagamento/623a7ec4-86c0", "/pagamento"),
        ("/produto/<script>", "/outras"),
        ("/wp-admin", "/outras"),
    ],
)
def test_normalizar_caminho(caminho, esperado):
    assert normalizar_caminho(caminho) == esperado


def test_post_grava_caminho_normalizado():
    with patch("app.api.v1.visitas.registrar_visita") as reg:
        r = client.post("/api/visitas", json={"caminho": "/rastreio/abc", "nova_visita": True})
    assert r.status_code == 204
    reg.assert_called_once_with("/rastreio", True)


def test_post_tem_rate_limit():
    with patch("app.api.v1.visitas.registrar_visita"):
        codigos = [client.post("/api/visitas", json={"caminho": "/"}).status_code for _ in range(61)]
    assert codigos[-1] == 429


def test_resumo_exige_login():
    assert client.get("/api/admin/visitas").status_code in (401, 403)


def test_resumo_para_admin():
    app.dependency_overrides[get_admin_user] = lambda: SimpleNamespace(id="a")
    with patch("app.api.v1.visitas.resumo_visitas", return_value={"por_dia": []}) as res:
        r = client.get("/api/admin/visitas?dias=7")
    assert r.json() == {"por_dia": []}
    res.assert_called_once_with(7)
