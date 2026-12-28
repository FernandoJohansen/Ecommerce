"""Frete fixo + regra de frete grátis.

Ponta Grossa (área urbana) tem entrega local, com valor e prazo próprios; o
resto do Brasil é postado manualmente pelos Correios por um valor único. Os
dois saem de graça quando o subtotal dos itens atinge
FRETE_GRATIS_MINIMO_CENTAVOS.
"""

import re

from fastapi import HTTPException

from app.core.config import (
    FRETE_FIXO_CENTAVOS,
    FRETE_GRATIS_MINIMO_CENTAVOS,
    FRETE_LOCAL_CENTAVOS,
)
from app.services.product_service import mapa_produtos, preco_unitario

SERVICO_CORREIOS_ID = 1
SERVICO_LOCAL_ID = 2


def _so_digitos_cep(cep: str) -> str:
    digitos = re.sub(r"\D", "", cep)
    if len(digitos) != 8:
        raise HTTPException(status_code=422, detail="CEP deve ter 8 dígitos")
    return digitos


def _entrega_local(cep: str) -> bool:
    """Área urbana de Ponta Grossa: 84000-000 a 84099-999. Os distritos rurais
    (84105, 84110, 84115 e 84120) ficam fora e vão pelos Correios."""
    return cep.startswith("840")


def cotar_frete(cep_destino: str, itens: list[dict]) -> dict:
    """Frete para uma lista de itens {produto_nome, tamanho, refil,
    quantidade}. O subtotal que decide o frete grátis é calculado no servidor
    com os preços do catálogo."""
    local = _entrega_local(_so_digitos_cep(cep_destino))
    produtos = mapa_produtos()
    subtotal = sum(
        preco_unitario(produtos, item["produto_nome"], item["tamanho"], item["refil"])
        * item["quantidade"]
        for item in itens
    )
    gratis = subtotal >= FRETE_GRATIS_MINIMO_CENTAVOS
    if local:
        opcao = {
            "servico_id": SERVICO_LOCAL_ID,
            "nome": "Entrega local",
            "transportadora": "Ponta Grossa",
            "valor_centavos": FRETE_LOCAL_CENTAVOS,
            "prazo_descricao": (
                "Entrega em até 48 horas após a confirmação do pagamento. "
                "Entregamos de segunda a sábado (sábado até as 17h); "
                "o domingo não conta no prazo."
            ),
        }
    else:
        opcao = {
            "servico_id": SERVICO_CORREIOS_ID,
            "nome": "Envio",
            # "Correios" no nome do serviço liga o link de rastreio do site
            "transportadora": "Correios",
            "valor_centavos": FRETE_FIXO_CENTAVOS,
            "prazo_descricao": (
                "Postagem em até 2 dias úteis após a confirmação do pagamento, "
                "mais o prazo dos Correios para o seu CEP."
            ),
        }
    if gratis:
        opcao["valor_centavos"] = 0
    return {
        "opcoes": [{**opcao, "prazo_dias": None, "frete_gratis": gratis}],
        "frete_gratis_minimo_centavos": FRETE_GRATIS_MINIMO_CENTAVOS,
    }


def frete_do_pedido(cep_destino: str, itens: list[dict], servico_id: int) -> dict:
    """Recálculo server-side na criação do pedido: nunca confia no valor de
    frete vindo do cliente. Retorna a opção escolhida ou 422 se não existe."""
    for opcao in cotar_frete(cep_destino, itens)["opcoes"]:
        if opcao["servico_id"] == servico_id:
            return opcao
    raise HTTPException(
        status_code=422,
        detail="A opção de frete escolhida não está mais disponível; recalcule o frete.",
    )
