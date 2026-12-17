from fastapi import APIRouter

from app.core.politicas import POLITICAS_VERSOES_ACEITAS

router = APIRouter(prefix="/politicas", tags=["politicas"])


# Público: o deploy do frontend confere que a versão das políticas que vai
# publicar já é aceita pelo backend em produção (IN-05 da revisão da Fase 12).
@router.get("/versoes")
def get_versoes_aceitas() -> dict:
    return {"versoes": sorted(POLITICAS_VERSOES_ACEITAS)}
