"""Frete fixo para todo o Brasil, grátis a partir do mínimo."""

import os

os.environ.setdefault("SUPABASE_URL", "https://test-project.supabase.co")
os.environ.setdefault("SUPABASE_KEY", "test-service-role-key-for-unit-tests-only")
os.environ.setdefault("ENVIRONMENT", "development")

from unittest.mock import patch

import pytest
from fastapi import HTTPException

from app.services.frete_service import (
    SERVICO_CORREIOS_ID,
    cotar_frete,
    frete_do_pedido,
)

_FS = "app.services.frete_service."


def _itens(quantidade: int = 1) -> list[dict]:
    return [{"produto_nome": "Difusor", "tamanho": "250ml", "refil": False, "quantidade": quantidade}]


@pytest.fixture(autouse=True)
def _config():
    with (
        patch(_FS + "FRETE_FIXO_CENTAVOS", 2200),
        patch(_FS + "FRETE_GRATIS_MINIMO_CENTAVOS", 30000),
        patch(_FS + "mapa_produtos", return_value={}),
    ):
        yield


def _cotar(preco: int, quantidade: int = 1, cep: str = "01310-100") -> dict:
    with patch(_FS + "preco_unitario", return_value=preco):
        return cotar_frete(cep, _itens(quantidade))


# Ponta Grossa paga o mesmo valor que o resto do Brasil
@pytest.mark.parametrize("cep", ["01310100", "69005-010", "84015-460", "84110-000"])
def test_valor_unico_para_todo_o_brasil(cep):
    [opcao] = _cotar(5000, cep=cep)["opcoes"]
    assert opcao["valor_centavos"] == 2200
    assert opcao["frete_gratis"] is False
    assert opcao["transportadora"] == "Correios"
    assert "2 dias úteis" in opcao["prazo_descricao"]


@pytest.mark.parametrize(
    ("preco", "quantidade", "valor"),
    [(29999, 1, 2200), (30000, 1, 0), (15000, 2, 0), (45000, 1, 0)],
)
def test_frete_gratis_a_partir_do_minimo(preco, quantidade, valor):
    [opcao] = _cotar(preco, quantidade)["opcoes"]
    assert opcao["valor_centavos"] == valor
    assert opcao["frete_gratis"] is (valor == 0)


def test_cep_invalido_422():
    with pytest.raises(HTTPException) as erro:
        _cotar(5000, cep="8401-000")
    assert erro.value.status_code == 422


def test_frete_do_pedido_recusa_opcao_inexistente():
    with patch(_FS + "preco_unitario", return_value=5000):
        opcao = frete_do_pedido("01310100", _itens(), SERVICO_CORREIOS_ID)
        assert opcao["valor_centavos"] == 2200
        with pytest.raises(HTTPException) as erro:
            frete_do_pedido("01310100", _itens(), 999)
    assert erro.value.status_code == 422
