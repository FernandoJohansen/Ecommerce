"""Contador de visitas do painel: só totais por dia e página, sem dado pessoal."""

import re

from fastapi import APIRouter, Depends, Query, Request, Response
from pydantic import BaseModel, Field

from app.core.ratelimit import limiter
from app.dependencies.auth import get_admin_user
from app.repositories.visita_repository import registrar_visita, resumo_visitas

router = APIRouter(tags=["visitas"])

_PAGINAS = {
    "produtos", "sobre", "atendimento", "carrinho", "checkout", "pagamento", "pedidos",
    "rastreio", "perfil", "login", "cadastro", "esqueci-senha", "redefinir-senha",
    "privacidade", "termos", "trocas-e-devolucoes",
}
_PRODUTO = re.compile(r"/produto/[a-z0-9-]{1,80}")


def normalizar_caminho(caminho: str) -> str:
    """Página contável. Descarta IDs (/pagamento/<id> vira /pagamento) e junta o
    que não existe em "/outras", para ninguém encher a tabela com URLs inventadas."""
    if caminho == "/" or _PRODUTO.fullmatch(caminho):
        return caminho
    primeira = caminho.strip("/").split("/")[0]
    return f"/{primeira}" if primeira in _PAGINAS else "/outras"


class VisitaCreate(BaseModel):
    caminho: str = Field(min_length=1, max_length=300, pattern=r"^/")
    nova_visita: bool = False


@router.post("/visitas", status_code=204)
@limiter.limit("60/minute")
def post_visita(request: Request, body: VisitaCreate) -> Response:
    registrar_visita(normalizar_caminho(body.caminho), body.nova_visita)
    return Response(status_code=204)


@router.get("/admin/visitas")
def get_visitas(dias: int = Query(default=30, ge=1, le=365), _user=Depends(get_admin_user)) -> dict:
    return resumo_visitas(dias)
