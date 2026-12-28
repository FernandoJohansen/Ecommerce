"""Aromas por produto: null = todos, lista = só os listados, vazia = sem aroma."""

import pytest
from fastapi import HTTPException

from app.services.product_service import SEM_AROMA, aroma_do_item

ATIVOS = {"Alecrim", "Nara", "Vanilla"}
PRODUTOS = {
    "Home Spray": {"aromas": None},
    "Antigo": {},
    "Car Spray": {"aromas": ["Alecrim", "Vanilla", "Desativado"]},
    "Difusor Elétrico": {"aromas": []},
}


@pytest.mark.parametrize("produto", ["Home Spray", "Antigo"])
def test_sem_restricao_aceita_qualquer_ativo(produto):
    assert aroma_do_item(PRODUTOS, produto, "Nara", ATIVOS) == "Nara"


def test_lista_aceita_so_os_listados():
    assert aroma_do_item(PRODUTOS, "Car Spray", "Vanilla", ATIVOS) == "Vanilla"


@pytest.mark.parametrize(
    "produto,aroma",
    [("Car Spray", "Nara"), ("Car Spray", "Desativado"), ("Home Spray", SEM_AROMA)],
)
def test_aroma_indisponivel_422(produto, aroma):
    with pytest.raises(HTTPException) as e:
        aroma_do_item(PRODUTOS, produto, aroma, ATIVOS)
    assert e.value.status_code == 422


def test_produto_sem_aroma_ignora_o_enviado():
    assert aroma_do_item(PRODUTOS, "Difusor Elétrico", "Alecrim", ATIVOS) == SEM_AROMA
