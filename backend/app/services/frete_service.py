"""Frete fixo + regra de frete grátis.

Valor único para todo o Brasil, postado manualmente pelos Correios. Sai de
graça quando o subtotal dos itens atinge FRETE_GRATIS_MINIMO_CENTAVOS.
"""

import re

from fastapi import HTTPException

from app.core.config import FRETE_FIXO_CENTAVOS, FRETE_GRATIS_MINIMO_CENTAVOS
from app.services.product_service import mapa_produtos, preco_unitario

SERVICO_CORREIOS_ID = 1


def _validar_cep(cep: str) -> None:
    if len(re.sub(r"\D", "", cep)) != 8:
        raise HTTPException(status_code=422, detail="CEP deve ter 8 dígitos")


def cotar_frete(cep_destino: str, itens: list[dict]) -> dict:
    """Frete para uma lista de itens {produto_nome, tamanho, refil,
    quantidade}. O subtotal que decide o frete grátis é calculado no servidor
    com os preços do catálogo."""
    _validar_cep(cep_destino)
    produtos = mapa_produtos()
    subtotal = sum(
        preco_unitario(produtos, item["produto_nome"], item["tamanho"], item["refil"])
        * item["quantidade"]
        for item in itens
    )
    gratis = subtotal >= FRETE_GRATIS_MINIMO_CENTAVOS
    opcao = {
        "servico_id": SERVICO_CORREIOS_ID,
        "nome": "Envio",
        # "Correios" no nome do serviço liga o link de rastreio do site
        "transportadora": "Correios",
        "valor_centavos": 0 if gratis else FRETE_FIXO_CENTAVOS,
        "prazo_dias": None,
        "prazo_descricao": (
            "Postagem em até 2 dias úteis após a confirmação do pagamento, "
            "mais o prazo dos Correios para o seu CEP."
        ),
        "frete_gratis": gratis,
    }
    return {
        "opcoes": [opcao],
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
