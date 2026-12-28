"""Persistência do aceite das políticas (D-07, D-08, D-09, D-10)."""

import logging
import os

os.environ.setdefault("SUPABASE_URL", "https://test-project.supabase.co")
os.environ.setdefault("SUPABASE_KEY", "test-service-role-key-for-unit-tests-only")
os.environ.setdefault("ENVIRONMENT", "development")

from datetime import datetime, timezone
from types import SimpleNamespace
from unittest.mock import MagicMock, patch

import pytest
from fastapi.testclient import TestClient

from app.core.ratelimit import limiter
from app.main import app
from app.schemas.cart import CartCheckoutRequest
from app.schemas.order import PedidoCreate

VERSAO = "2026-12-17"
_OS = "app.services.order_service."

ENDERECO = {
    "cep": "84010-000",
    "rua": "Rua Teste",
    "numero": "10",
    "bairro": "Centro",
    "cidade": "Ponta Grossa",
    "estado": "PR",
}
DADOS = {
    "nome_cliente": "Maria Silva",
    "telefone": "42999999999",
    "cpf_cnpj": "52998224725",
    "endereco": ENDERECO,
    "aceite_politicas": True,
    "politicas_versao": VERSAO,
}
ITEM = {
    "produto_nome": "Difusor",
    "tamanho": "250ml",
    "aroma": "Lavanda",
    "refil": False,
    "quantidade": 1,
}

FRETE = {"nome": "Envio", "transportadora": "Correios", "valor_centavos": 2200, "prazo_dias": None}


class TestRegistroPedido:
    def _criar(self, **kwargs):
        from app.services.order_service import criar_pedido

        captured = {}

        def fake_insert(data):
            captured.update(data)
            return {"id": "p1", **data}

        with (
            patch(_OS + "mapa_produtos", return_value={}),
            patch(_OS + "list_aromas", return_value=[{"nome": "Lavanda"}]),
            patch(_OS + "preco_unitario", return_value=5000),
            patch(_OS + "frete_do_pedido", return_value=FRETE),
            patch(_OS + "reservar_estoque_pedido"),
            patch(_OS + "insert_pedido", side_effect=fake_insert),
            patch(_OS + "insert_pedido_itens", side_effect=lambda itens: itens),
            patch("app.services.email_service.enviar_pedido_criado"),
        ):
            criar_pedido(
                itens=[ITEM],
                nome_cliente="Maria",
                telefone="42999999999",
                cpf_cnpj="52998224725",
                endereco=ENDERECO,
                observacoes=None,
                frete_servico_id=1,
                **kwargs,
            )
        return captured

    def test_grava_versao_e_timestamp_do_servidor(self):
        antes = datetime.now(timezone.utc)
        payload = self._criar(politicas_versao=VERSAO)
        depois = datetime.now(timezone.utc)
        assert payload["politicas_versao"] == VERSAO
        aceito = datetime.fromisoformat(payload["politicas_aceitas_em"])
        assert aceito.tzinfo is not None
        assert antes <= aceito <= depois

    def test_sem_versao_nao_grava_timestamp(self):
        payload = self._criar()
        assert payload["politicas_versao"] is None
        assert payload["politicas_aceitas_em"] is None

    def test_soma_frete_ao_total(self):
        payload = self._criar()
        assert payload["frete_centavos"] == 2200
        assert payload["frete_servico"] == "Envio — Correios"
        assert payload["total_centavos"] == 5000 + 2200

    def test_create_pedido_encaminha_versao(self):
        from app.services.order_service import create_pedido

        pedido = PedidoCreate(**DADOS, itens=[{"produto_nome": "Difusor", "tamanho": "250ml", "aroma": "Lavanda"}])
        with patch(_OS + "criar_pedido", return_value={}) as criar:
            create_pedido(pedido, user_id="u1")
        assert criar.call_args.kwargs["politicas_versao"] == VERSAO

    def test_checkout_cart_encaminha_versao(self):
        from app.services import cart_service

        dados = CartCheckoutRequest(**DADOS)
        item = {**ITEM, "id": "i1"}
        with (
            patch.object(cart_service, "get_items", return_value=[item]),
            patch.object(cart_service, "clear_items"),
            patch.object(cart_service, "criar_pedido", return_value={"id": "p1"}) as criar,
        ):
            cart_service.checkout_cart(SimpleNamespace(id="u1"), dados)
        assert criar.call_args.kwargs["politicas_versao"] == VERSAO

    def test_timestamp_do_cliente_ignorado(self):
        pedido = PedidoCreate(
            **DADOS,
            politicas_aceitas_em="2000-01-01T00:00:00Z",
            itens=[{"produto_nome": "Difusor", "tamanho": "250ml", "aroma": "Lavanda"}],
        )
        assert not hasattr(pedido, "politicas_aceitas_em")


@pytest.fixture
def _limpa_limiter():
    limiter.reset()
    yield
    limiter.reset()


def _sign_up(identities, session=None):
    user = SimpleNamespace(id="u1", email="m@example.com", identities=identities)
    mock = MagicMock()
    mock.auth.sign_up.return_value = SimpleNamespace(user=user, session=session)
    return mock


BODY = {
    "name": "Maria",
    "phone": "42999999999",
    "email": "m@example.com",
    "password": "umasenhaboa123",
    "aceite_politicas": True,
    "politicas_versao": VERSAO,
}


@pytest.mark.usefixtures("_limpa_limiter")
class TestRegistroCadastro:
    def _post(self, identities, registrar_side_effect=None):
        client = TestClient(app)
        self.auth = _sign_up(identities)
        with (
            patch("app.api.v1.auth.senha_vazada", return_value=False),
            patch("app.api.v1.auth.supabase_auth", self.auth),
            patch("app.api.v1.auth.registrar_consentimento", side_effect=registrar_side_effect) as reg,
        ):
            resp = client.post("/api/auth/signup", json=BODY)
        return resp, reg

    def test_novo_usuario_registra_consentimento(self):
        resp, reg = self._post([{"id": "x"}])
        assert resp.status_code == 201
        reg.assert_called_once_with("u1", VERSAO, tipo="cadastro")

    def test_email_existente_nao_registra_e_resposta_igual(self):
        novo, _ = self._post([{"id": "x"}])
        existente, reg = self._post([])
        reg.assert_not_called()
        assert existente.status_code == novo.status_code == 201
        assert existente.json() == novo.json()
        assert existente.json()["needs_confirmation"] is True

    def test_falha_ao_registrar_nao_quebra_signup(self, caplog):
        with caplog.at_level(logging.ERROR, logger="app.api.v1.auth"):
            resp, reg = self._post([{"id": "x"}], registrar_side_effect=RuntimeError("db"))
        assert resp.status_code == 201
        reg.assert_called_once()
        assert any(r.levelno >= logging.ERROR for r in caplog.records)

    def test_falha_ao_registrar_grava_fallback_em_app_metadata(self):
        self._post([{"id": "x"}], registrar_side_effect=RuntimeError("db"))
        self.auth.auth.admin.update_user_by_id.assert_called_once()
        uid, attrs = self.auth.auth.admin.update_user_by_id.call_args.args
        assert uid == "u1"
        meta = attrs["app_metadata"]
        assert meta["politicas_versao"] == VERSAO
        sign_up_data = self.auth.auth.sign_up.call_args.args[0]["options"]["data"]
        assert meta["politicas_aceitas_em"] == sign_up_data["politicas_aceitas_em"]
        assert "user_metadata" not in attrs

    def test_sucesso_nao_grava_app_metadata(self):
        self._post([{"id": "x"}])
        self.auth.auth.admin.update_user_by_id.assert_not_called()

    def test_falha_no_fallback_nao_quebra_signup(self, caplog):
        client = TestClient(app)
        auth = _sign_up([{"id": "x"}])
        auth.auth.admin.update_user_by_id.side_effect = RuntimeError("gotrue")
        with (
            caplog.at_level(logging.ERROR, logger="app.api.v1.auth"),
            patch("app.api.v1.auth.senha_vazada", return_value=False),
            patch("app.api.v1.auth.supabase_auth", auth),
            patch("app.api.v1.auth.registrar_consentimento", side_effect=RuntimeError("db")),
        ):
            resp = client.post("/api/auth/signup", json=BODY)
        assert resp.status_code == 201
        assert sum(r.levelno >= logging.ERROR for r in caplog.records) >= 2

    def test_aceite_gravado_no_user_metadata_do_sign_up(self):
        self._post([{"id": "x"}])
        data = self.auth.auth.sign_up.call_args.args[0]["options"]["data"]
        assert data["politicas_versao"] == VERSAO
        assert datetime.fromisoformat(data["politicas_aceitas_em"]).tzinfo is not None
