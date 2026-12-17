from app.core.database import supabase


def registrar_consentimento(user_id: str, versao: str, tipo: str = "cadastro") -> None:
    # aceito_em fica por conta do default now() do banco (D-09).
    supabase.table("consentimentos").insert(
        {"user_id": user_id, "tipo": tipo, "politicas_versao": versao}
    ).execute()
