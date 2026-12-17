"""Sem pagamento online ou sem cálculo de frete, nenhum pedido novo é aceito
(D-10 da Fase 10): o WhatsApp é só para dúvidas, nunca para pedido, pagamento
ou entrega."""

import os

os.environ.setdefault("SUPABASE_URL", "https://test-project.supabase.co")
os.environ.setdefault("SUPABASE_KEY", "test-service-role-key-for-unit-tests-only")
os.environ.setdefault("ENVIRONMENT", "development")

from types import SimpleNamespace
from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient

from app.core.politicas import POLITICAS_VERSOES_ACEITAS
from app.core.ratelimit import limiter
from app.dependencies.auth import get_current_user
from app.main import app
from app.services.payment_service import MENSAGEM_COMPRAS_INDISPONIVEIS

client = TestClient(app)
# A resposta mockada não passa no response_model; aqui só importa o serviço ser chamado
client_tolerante = TestClient(app, raise_server_exceptions=False)

DADOS = {
    "nome_cliente": "Maria Silva",
    "telefone": "42999999999",
    "cpf_cnpj": "52998224725",
    "endereco": {
        "cep": "84010-000",
        "rua": "Rua Teste",
        "numero": "10",
        "bairro": "Centro",
        "cidade": "Ponta Grossa",
        "estado": "PR",
    },
    "aceite_politicas": True,
    "politicas_versao": next(iter(POLITICAS_VERSOES_ACEITAS)),
}
PEDIDO = {**DADOS, "itens": [{"produto_nome": "Difusor", "tamanho": "250ml", "aroma": "Lavanda"}]}
CRIADO = {"id": "00000000-0000-0000-0000-000000000001"}


@pytest.fixture(autouse=True)
def _reset_limiter():
    limiter.reset()
    yield
    limiter.reset()


@pytest.fixture
def logado():
    app.dependency_overrides[get_current_user] = lambda: SimpleNamespace(id="u1")
    yield
    app.dependency_overrides.pop(get_current_user, None)


class TestSemPagamentoOnline:
    def test_post_pedidos_503(self):
        with (
            patch("app.services.payment_service.MERCADO_PAGO_ENABLED", False),
            patch("app.api.v1.orders.create_pedido") as svc,
        ):
            r = client.post("/api/pedidos", json=PEDIDO)
        assert r.status_code == 503
        assert r.json()["detail"] == MENSAGEM_COMPRAS_INDISPONIVEIS
        svc.assert_not_called()

    def test_finalizar_carrinho_503(self, logado):
        with (
            patch("app.services.payment_service.MERCADO_PAGO_ENABLED", False),
            patch("app.api.v1.cart.checkout_cart") as svc,
        ):
            r = client.post("/api/carrinho/finalizar", json=DADOS)
        assert r.status_code == 503
        svc.assert_not_called()

    def test_validacao_vem_antes(self):
        # Sem aceite das políticas continua 422, não 503
        sem_aceite = {k: v for k, v in PEDIDO.items() if k != "aceite_politicas"}
        with patch("app.services.payment_service.MERCADO_PAGO_ENABLED", False):
            r = client.post("/api/pedidos", json=sem_aceite)
        assert r.status_code == 422


class TestSemFrete:
    def test_post_pedidos_503_sem_melhor_envio(self):
        with (
            patch("app.services.payment_service.MERCADO_PAGO_ENABLED", True),
            patch("app.services.payment_service.MELHOR_ENVIO_ENABLED", False),
            patch("app.api.v1.orders.create_pedido") as svc,
        ):
            r = client.post("/api/pedidos", json=PEDIDO)
        assert r.status_code == 503
        assert r.json()["detail"] == MENSAGEM_COMPRAS_INDISPONIVEIS
        svc.assert_not_called()

    def test_finalizar_carrinho_503_sem_melhor_envio(self, logado):
        with (
            patch("app.services.payment_service.MERCADO_PAGO_ENABLED", True),
            patch("app.services.payment_service.MELHOR_ENVIO_ENABLED", False),
            patch("app.api.v1.cart.checkout_cart") as svc,
        ):
            r = client.post("/api/carrinho/finalizar", json=DADOS)
        assert r.status_code == 503
        svc.assert_not_called()


class TestComPagamentoEFrete:
    def test_post_pedidos_cria(self):
        with (
            patch("app.services.payment_service.MERCADO_PAGO_ENABLED", True),
            patch("app.services.payment_service.MELHOR_ENVIO_ENABLED", True),
            patch("app.api.v1.orders.create_pedido", return_value=CRIADO) as svc,
            patch("app.api.v1.orders.gerar_token_pagamento", return_value="tok"),
        ):
            r = client_tolerante.post("/api/pedidos", json=PEDIDO)
        svc.assert_called_once()
        assert r.status_code != 503

    def test_finalizar_carrinho_cria(self, logado):
        with (
            patch("app.services.payment_service.MERCADO_PAGO_ENABLED", True),
            patch("app.services.payment_service.MELHOR_ENVIO_ENABLED", True),
            patch("app.api.v1.cart.checkout_cart", return_value=CRIADO) as svc,
            patch("app.api.v1.cart.gerar_token_pagamento", return_value="tok"),
        ):
            r = client_tolerante.post("/api/carrinho/finalizar", json=DADOS)
        svc.assert_called_once()
        assert r.status_code != 503
