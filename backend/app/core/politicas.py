"""Aceite das políticas da loja (Termos de uso, Privacidade, Trocas) — LGPD.

Sem I/O: só a lista de versões aceitas e a validação do aceite.
"""

from typing import Annotated

from pydantic import StringConstraints

# Deve conter POLITICAS_VERSAO de frontend/src/lib/loja.ts. Versões antigas
# podem ser mantidas aqui para tolerar frontends em cache durante um deploy.
POLITICAS_VERSOES_ACEITAS: frozenset[str] = frozenset(
    {"2026-12-17", "2026-12-27", "2026-12-27-2"}
)


# Tipo único do campo politicas_versao em signup e pedidos: mesma
# normalização nos dois fluxos (IN-01 da revisão da Fase 12).
PoliticasVersao = Annotated[str, StringConstraints(strip_whitespace=True, max_length=20)]


def exigir_aceite(aceite: bool, versao: str) -> str:
    """Valida o aceite e devolve a versão aceita; levanta ValueError (pt-BR)."""
    if aceite is not True:
        raise ValueError("É necessário aceitar os Termos de uso e as políticas da loja")
    if versao not in POLITICAS_VERSOES_ACEITAS:
        raise ValueError("Versão das políticas inválida")
    return versao
