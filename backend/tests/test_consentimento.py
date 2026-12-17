"""Aceite das políticas (D-09): obrigatório em signup, POST /pedidos e checkout do carrinho."""

import os

os.environ.setdefault("SUPABASE_URL", "https://test-project.supabase.co")
os.environ.setdefault("SUPABASE_KEY", "test-service-role-key-for-unit-tests-only")
os.environ.setdefault("ENVIRONMENT", "development")

from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.core.politicas import POLITICAS_VERSOES_ACEITAS, exigir_aceite
from app.core.ratelimit import limiter
from app.main import app
from app.schemas.auth import SignupRequest
from app.schemas.cart import CartCheckoutRequest
from app.schemas.order import PedidoCreate

VERSAO = "2026-12-17"
client = TestClient(app)


@pytest.fixture(autouse=True)
def _reset_limiter():
    limiter.reset()
    yield
    limiter.reset()


def _dados(**extra) -> dict:
    base = {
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
    }
    base.update(extra)
    return base


def _pedido(**extra) -> dict:
    return _dados(
        itens=[{"produto_nome": "Difusor", "tamanho": "250ml", "aroma": "Lavanda"}],
        **extra,
    )


def _consent(**over) -> dict:
    return {"aceite_politicas": True, "politicas_versao": VERSAO, **over}


def _signup(**extra) -> dict:
    base = {"name": "Maria", "phone": "42999999999", "email": "m@example.com", "password": "umasenhaboa123"}
    base.update(extra)
    return base


class TestExigirAceite:
    def test_valido_devolve_versao(self):
        assert exigir_aceite(True, VERSAO) == VERSAO

    def test_falso_levanta(self):
        with pytest.raises(ValueError, match="aceitar"):
            exigir_aceite(False, VERSAO)

    def test_versao_desconhecida_levanta(self):
        with pytest.raises(ValueError, match="Versão"):
            exigir_aceite(True, "1999-01-01")

    def test_versao_atual_na_lista(self):
        assert VERSAO in POLITICAS_VERSOES_ACEITAS


class TestSchemasPedido:
    @pytest.mark.parametrize("model,builder", [(PedidoCreate, _pedido), (CartCheckoutRequest, _dados)])
    def test_valido(self, model, builder):
        assert model(**builder(**_consent())).aceite_politicas is True

    @pytest.mark.parametrize("model,builder", [(PedidoCreate, _pedido), (CartCheckoutRequest, _dados)])
    @pytest.mark.parametrize(
        "extra",
        [
            {},
            {"politicas_versao": VERSAO},
            {"aceite_politicas": True},
            _consent(aceite_politicas=False),
            _consent(aceite_politicas="true"),
            _consent(aceite_politicas=1),
            _consent(politicas_versao="1999-01-01"),
        ],
    )
    def test_invalido(self, model, builder, extra):
        with pytest.raises(ValidationError):
            model(**builder(**extra))


class TestSignupRequest:
    def test_valido(self):
        assert SignupRequest(**_signup(**_consent())).politicas_versao == VERSAO

    @pytest.mark.parametrize(
        "extra",
        [{}, _consent(aceite_politicas=False), _consent(aceite_politicas="true"), _consent(politicas_versao="x")],
    )
    def test_invalido(self, extra):
        with pytest.raises(ValidationError):
            SignupRequest(**_signup(**extra))


class TestEndpoints:
    def test_pedidos_sem_aceite_422(self):
        with patch("app.api.v1.orders.create_pedido") as svc:
            r = client.post("/api/pedidos", json=_pedido())
        assert r.status_code == 422
        svc.assert_not_called()

    def test_signup_sem_aceite_422(self):
        with (
            patch("app.api.v1.auth.supabase_auth") as sb,
            patch("app.api.v1.auth.senha_vazada") as vazada,
        ):
            r = client.post("/api/auth/signup", json=_signup())
        assert r.status_code == 422
        sb.auth.sign_up.assert_not_called()
        vazada.assert_not_called()

    def test_signup_com_aceite_passa_validacao(self):
        with (
            patch("app.api.v1.auth.supabase_auth"),
            patch("app.api.v1.auth.senha_vazada", return_value=True),
        ):
            r = client.post("/api/auth/signup", json=_signup(**_consent()))
        # Passou da validação e parou na checagem de senha vazada (400)
        assert r.status_code == 400

    def test_versao_com_espacos_aceita_em_signup_e_pedido(self):
        # IN-01: mesma normalização nos dois fluxos
        versao = f" {VERSAO} "
        assert SignupRequest(**_signup(**_consent(politicas_versao=versao))).politicas_versao == VERSAO
        assert PedidoCreate(**_pedido(**_consent(politicas_versao=versao))).politicas_versao == VERSAO
