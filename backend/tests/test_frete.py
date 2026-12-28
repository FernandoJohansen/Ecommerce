"""Frete fixo (local em Ponta Grossa, Correios no resto), grátis a partir do mínimo."""

import os

os.environ.setdefault("SUPABASE_URL", "https://test-project.supabase.co")
os.environ.setdefault("SUPABASE_KEY", "test-service-role-key-for-unit-tests-only")
os.environ.setdefault("ENVIRONMENT", "development")

from unittest.mock import patch

import pytest
from fastapi import HTTPException

from app.services.frete_service import (
    SERVICO_CORREIOS_ID,
    SERVICO_LOCAL_ID,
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
        patch(_FS + "FRETE_LOCAL_CENTAVOS", 1500),
        patch(_FS + "FRETE_GRATIS_MINIMO_CENTAVOS", 30000),
        patch(_FS + "mapa_produtos", return_value={}),
    ):
        yield


def _cotar(preco: int, quantidade: int = 1, cep: str = "01310-100") -> dict:
    with patch(_FS + "preco_unitario", return_value=preco):
        return cotar_frete(cep, _itens(quantidade))


@pytest.mark.parametrize("cep", ["84000-000", "84015-460", "84099999"])
def test_ponta_grossa_tem_entrega_local(cep):
    [opcao] = _cotar(5000, cep=cep)["opcoes"]
    assert opcao["servico_id"] == SERVICO_LOCAL_ID
    assert opcao["valor_centavos"] == 1500
    assert "48 horas" in opcao["prazo_descricao"]


def test_ponta_grossa_gratis_a_partir_do_minimo():
    [opcao] = _cotar(30000, cep="84015-460")["opcoes"]
    assert opcao["servico_id"] == SERVICO_LOCAL_ID
    assert opcao["valor_centavos"] == 0


# Inclui Carambeí, Palmeira e um distrito rural de Ponta Grossa (Itaiacoca)
@pytest.mark.parametrize(
    "cep", ["01310100", "69005-010", "84145-000", "84130-000", "84110-000", "83999-999"]
)
def test_valor_unico_fora_de_ponta_grossa(cep):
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
            frete_do_pedido("01310100", _itens(), SERVICO_LOCAL_ID)
    assert erro.value.status_code == 422
