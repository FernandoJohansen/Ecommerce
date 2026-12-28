from app.core.database import supabase


def registrar_visita(caminho: str, nova_visita: bool) -> None:
    supabase.rpc("registrar_visita", {"p_caminho": caminho, "p_nova": nova_visita}).execute()


def resumo_visitas(dias: int) -> dict:
    result = supabase.rpc("resumo_visitas", {"p_dias": dias}).execute()
    return result.data or {"por_dia": [], "por_pagina": []}
