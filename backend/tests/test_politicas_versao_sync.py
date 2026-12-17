"""POLITICAS_VERSAO do frontend precisa estar em POLITICAS_VERSOES_ACEITAS.

Se divergirem, todo cadastro e todo checkout recebem 422 ("Versão das
políticas inválida"). Este teste roda no CI com o repositório completo.
"""

import re
from pathlib import Path

import pytest

from app.core.politicas import POLITICAS_VERSOES_ACEITAS

LOJA_TS = Path(__file__).resolve().parents[2] / "frontend" / "src" / "lib" / "loja.ts"


def test_versao_do_frontend_e_aceita_pelo_backend():
    if not LOJA_TS.parent.parent.parent.is_dir():
        pytest.skip("frontend/ ausente (ex.: imagem só do backend)")
    src = LOJA_TS.read_text(encoding="utf-8")
    m = re.search(r'export const POLITICAS_VERSAO = "([^"]+)"', src)
    assert m, "POLITICAS_VERSAO não encontrada em frontend/src/lib/loja.ts"
    assert m.group(1) in POLITICAS_VERSOES_ACEITAS, (
        f"POLITICAS_VERSAO={m.group(1)!r} do frontend não está em "
        "POLITICAS_VERSOES_ACEITAS (backend/app/core/politicas.py)"
    )


def test_endpoint_versoes_lista_as_aceitas():
    from fastapi.testclient import TestClient

    from app.core.politicas import POLITICAS_VERSOES_ACEITAS
    from app.main import app

    r = TestClient(app).get("/api/politicas/versoes")
    assert r.status_code == 200
    assert set(r.json()["versoes"]) == set(POLITICAS_VERSOES_ACEITAS)
