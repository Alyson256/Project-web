from __future__ import annotations

from typing import Any
import urllib.error
import urllib.request

from django.conf import settings
from django.contrib.auth.models import User
from google.auth import transport as google_transport
from google.oauth2 import id_token as google_id_token
from rest_framework import exceptions
from rest_framework_simplejwt.authentication import JWTAuthentication
from rest_framework_simplejwt.exceptions import InvalidToken, TokenError

from .models import PerfilMembro


class _UrllibGoogleResponse(google_transport.Response):
    def __init__(self, status_code: int, headers: dict[str, str], data: bytes):
        self._status = status_code
        self._headers = headers
        self._data = data

    @property
    def status(self) -> int:
        return self._status

    @property
    def headers(self) -> dict[str, str]:
        return self._headers

    @property
    def data(self) -> bytes:
        return self._data


class _UrllibGoogleRequest(google_transport.Request):
    """Transporte HTTP baseado em stdlib (urllib) para google-auth sem depender do pacote 'requests'."""

    def __call__(
        self,
        url: str,
        method: str = "GET",
        body: bytes | None = None,
        headers: dict[str, str] | None = None,
        timeout: float | None = 10,
        **kwargs: Any,
    ) -> google_transport.Response:
        req = urllib.request.Request(url, data=body, headers=headers or {}, method=method)
        try:
            with urllib.request.urlopen(req, timeout=timeout or 10) as resp:  # noqa: S310
                return _UrllibGoogleResponse(
                    status_code=resp.status,
                    headers=dict(resp.headers.items()),
                    data=resp.read(),
                )
        except urllib.error.HTTPError as exc:
            return _UrllibGoogleResponse(
                status_code=exc.code,
                headers=dict(exc.headers.items()) if exc.headers else {},
                data=exc.read(),
            )


DEV_ROLE_PROFILES: dict[str, tuple[str, str, str, str]] = {
    "dev_visitante": ("visitante@potengi.org", "Visitante", "", PerfilMembro.Cargo.VISITANTE),
    "dev_aprendiz": ("laura@potengi.org", "Dona", "Laura", PerfilMembro.Cargo.APRENDIZ),
    "dev_aprendiz_gestor": ("carlos@potengi.org", "Carlos", "Aprendiz", PerfilMembro.Cargo.APRENDIZ_GESTOR),
    "dev_produtor": ("maria@potengi.org", "Maria", "Artesã", PerfilMembro.Cargo.PRODUTOR),
    "dev_gestor": ("ana@potengi.org", "Ana", "Gestora", PerfilMembro.Cargo.GESTOR),
    "dev_adm": ("admin@potengi.org", "Administrador", "Geral", PerfilMembro.Cargo.ADMIN),
}


def get_or_create_dev_user(dev_token: str) -> User | None:
    """Provisiona usuário de simulação local exclusivamente quando DEBUG=True."""
    if not settings.DEBUG or dev_token not in DEV_ROLE_PROFILES:
        return None

    email, first_name, last_name, cargo = DEV_ROLE_PROFILES[dev_token]
    user, _ = User.objects.get_or_create(
        username=dev_token,
        defaults={
            "email": email,
            "first_name": first_name,
            "last_name": last_name,
            "is_staff": cargo == PerfilMembro.Cargo.ADMIN,
        },
    )
    perfil, created = PerfilMembro.objects.get_or_create(
        user=user,
        defaults={
            "role": cargo,
            "uid_externo": dev_token,
            "email_verificado": True,
            "status_cooperativa": "treinamento"
            if cargo in (PerfilMembro.Cargo.APRENDIZ, PerfilMembro.Cargo.APRENDIZ_GESTOR)
            else "ativo",
        },
    )
    if not created and perfil.role != cargo:
        perfil.role = cargo
        perfil.save(update_fields=["role"])
    return user


def verify_external_google_token(raw_token: str) -> dict[str, Any]:
    """
    Valida criptograficamente um ID Token Google OAuth 2.0 (Google Identity Services)
    ou Firebase Auth (Google SecureToken) usando as chaves públicas oficiais do Google.
    """
    if not raw_token or not raw_token.strip():
        raise exceptions.AuthenticationFailed("Token Google ausente.")

    token = raw_token.strip()
    transport_req = _UrllibGoogleRequest()
    google_client_id = getattr(settings, "GOOGLE_OAUTH_CLIENT_ID", "") or None
    firebase_project_id = getattr(settings, "FIREBASE_PROJECT_ID", "") or None

    errors: list[str] = []

    try:
        claims = google_id_token.verify_oauth2_token(
            token,
            transport_req,
            audience=google_client_id,
        )
        if claims.get("iss") not in ("accounts.google.com", "https://accounts.google.com"):
            raise ValueError("Emissor OAuth2 inválido.")
        return dict(claims)
    except Exception as exc:  # noqa: BLE001
        errors.append(str(exc))

    try:
        claims = google_id_token.verify_firebase_token(
            token,
            transport_req,
            audience=firebase_project_id,
        )
        if claims:
            return dict(claims)
    except Exception as exc:  # noqa: BLE001
        errors.append(str(exc))

    raise exceptions.AuthenticationFailed(
        f"Não foi possível validar o token Google com segurança ({'; '.join(errors[:1])})."
    )


class CooperativeJWTAuthentication(JWTAuthentication):
    """
    Autenticador primário DRF:
    1. Valida JWT assinado pelo Django (SimpleJWT).
    2. Em modo DEBUG=True local, aceita tokens de simulação 'dev_<cargo>' do DevRoleSwitcher.
    3. Caso receba um Google/Firebase ID Token válido diretamente, resolve o usuário correspondente.
    """

    def authenticate(self, request):
        header = self.get_header(request)
        if header is None:
            return None

        raw_token = self.get_raw_token(header)
        if raw_token is None:
            return None

        token_str = raw_token.decode("utf-8", errors="ignore").strip()
        if not token_str:
            return None

        if settings.DEBUG and token_str.startswith("dev_"):
            dev_user = get_or_create_dev_user(token_str)
            if dev_user is not None:
                return (dev_user, None)

        try:
            validated_token = self.get_validated_token(raw_token)
            return self.get_user(validated_token), validated_token
        except (InvalidToken, TokenError):
            pass

        # Fallback: se o cliente enviou um Google/Firebase ID Token antes do sync concluir
        if token_str.count(".") == 2:
            try:
                claims = verify_external_google_token(token_str)
                email = (claims.get("email") or "").strip().lower()
                sub = str(claims.get("sub") or claims.get("user_id") or "").strip()
                perfil = None
                if sub:
                    perfil = PerfilMembro.objects.select_related("user").filter(uid_externo=sub).first()
                if perfil is None and email:
                    user = User.objects.filter(email__iexact=email).first()
                    if user:
                        return (user, None)
                if perfil is not None:
                    return (perfil.user, None)
            except exceptions.AuthenticationFailed:
                pass

        return None
