from typing import Annotated

from pydantic import BaseModel, StrictBool, StringConstraints, model_validator

from app.core.politicas import exigir_aceite


class LoginRequest(BaseModel):
    email: Annotated[str, StringConstraints(strip_whitespace=True, max_length=254)]
    password: Annotated[str, StringConstraints(max_length=72)]


class LoginResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int
    user_email: str
    role: str = "customer"
    is_admin: bool = False


class SignupRequest(BaseModel):
    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]
    phone: Annotated[str, StringConstraints(strip_whitespace=True, min_length=8, max_length=20)]
    email: Annotated[str, StringConstraints(strip_whitespace=True, max_length=254)]
    # Mínimo 8 (NIST 800-63B); sem regras de composição — o que barra senha
    # fraca de verdade é a checagem de vazamento no signup (core/senha.py)
    password: Annotated[str, StringConstraints(min_length=8, max_length=72)]
    # Aceite dos Termos/políticas (D-09): obrigatório, sem default
    aceite_politicas: StrictBool
    politicas_versao: Annotated[str, StringConstraints(strip_whitespace=True, max_length=20)]

    @model_validator(mode="after")
    def valida_aceite(self):
        exigir_aceite(self.aceite_politicas, self.politicas_versao)
        return self


class SignupResponse(BaseModel):
    access_token: str | None = None
    token_type: str = "bearer"
    expires_in: int | None = None
    user_email: str
    needs_confirmation: bool


class ProfileResponse(BaseModel):
    id: str
    email: str
    role: str = "customer"
    name: str | None = None
    phone: str | None = None
    avatar_url: str | None = None


class ProfileUpdateRequest(BaseModel):
    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]


class RecuperarSenhaRequest(BaseModel):
    email: Annotated[str, StringConstraints(strip_whitespace=True, max_length=254)]


class RedefinirSenhaRequest(BaseModel):
    access_token: str
    password: Annotated[str, StringConstraints(min_length=8, max_length=72)]
