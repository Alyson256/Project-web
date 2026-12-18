from __future__ import annotations

from datetime import datetime
from decimal import Decimal, InvalidOperation
import uuid

from django.conf import settings
from django.contrib.auth.models import User
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import connection, transaction
from django.db.models import Count, F, Q
from django.utils import timezone
from rest_framework import status
from rest_framework.decorators import api_view, throttle_classes
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView
from rest_framework.viewsets import ReadOnlyModelViewSet
from rest_framework_simplejwt.tokens import RefreshToken

from .authentication import get_or_create_dev_user, verify_external_google_token
from .media_utils import decode_base64_image, persist_data_url_in_storage
from .models import (
    Aviso,
    Chamado,
    DesejoVisitante,
    Evento,
    LogAuditoria,
    PerfilMembro,
    Produto,
    SecaoCooperativa,
)
from .serializers import (
    AvisoFrontendSerializer,
    ChamadoFrontendSerializer,
    EventoSerializer,
    FrontendEventSerializer,
    LogAuditoriaFrontendSerializer,
    MemberFrontendSerializer,
    ProductItemSerializer,
    ProdutoSerializer,
)

ALLOWED_STORE_SECTIONS = {
    "siteContent",
    "trash",
    "promotions",
    "events",
    "publicEvents",
    "announcements",
    "tickets",
}


def _get_perfil_for_user(user: User) -> PerfilMembro:
    perfil, _ = PerfilMembro.objects.get_or_create(
        user=user,
        defaults={
            "role": PerfilMembro.Cargo.ADMIN if user.is_superuser else PerfilMembro.Cargo.VISITANTE,
            "uid_externo": f"django_{user.pk}",
            "email_verificado": True,
        },
    )
    return perfil


def _require_authenticated_perfil(request) -> PerfilMembro:
    if not request.user or not request.user.is_authenticated:
        raise PermissionDenied("Autenticação obrigatória para esta operação.")
    perfil = _get_perfil_for_user(request.user)
    if not perfil.ativo:
        raise PermissionDenied("Esta conta está desativada na associação.")
    return perfil


def _require_roles(request, allowed_roles: set[str]) -> PerfilMembro:
    perfil = _require_authenticated_perfil(request)
    if perfil.role not in allowed_roles:
        raise PermissionDenied("Permissão insuficiente para executar esta ação.")
    return perfil


def _actor_label(perfil: PerfilMembro) -> str:
    if perfil.role == PerfilMembro.Cargo.ADMIN:
        return "Suporte técnico"
    return perfil.user.get_full_name().strip() or perfil.user.username


def _record_audit(perfil: PerfilMembro | None, acao: str, detalhes: str) -> None:
    LogAuditoria.objects.create(
        acao=acao,
        detalhes=detalhes,
        usuario_nome=_actor_label(perfil) if perfil else "Sistema",
        ator=perfil,
    )


def _extract_bearer_token(request) -> str:
    auth_header = request.headers.get("Authorization", "")
    if auth_header.lower().startswith("bearer "):
        return auth_header[7:].strip()
    return ""


# ============================================================================
# ROTAS PÚBLICAS LEGADAS / RETROCOMPATÍVEIS (/api/produtos/ e /api/eventos/)
# ============================================================================


class ProdutoViewSet(ReadOnlyModelViewSet):
    serializer_class = ProdutoSerializer

    def get_queryset(self):
        return (
            Produto.objects.select_related("produtor__user")
            .annotate(desejos_total=Count("desejos", distinct=True))
            .filter(status=Produto.Status.PUBLICADO)
            .order_by("-id")
        )


class EventoViewSet(ReadOnlyModelViewSet):
    serializer_class = EventoSerializer

    def get_queryset(self):
        _purge_expired_events()
        return Evento.objects.filter(ativo=True).order_by("data_hora", "-id")


# ============================================================================
# HEALTHCHECK & AUTENTICAÇÃO GOOGLE / JWT
# ============================================================================


@api_view(["GET", "HEAD"])
def health_check_view(request):
    try:
        connection.ensure_connection()
        db_ok = True
    except Exception:  # noqa: BLE001
        db_ok = False

    http_status = status.HTTP_200_OK if db_ok else status.HTTP_503_SERVICE_UNAVAILABLE
    return Response(
        {
            "status": "ok" if db_ok else "degraded",
            "backend": "django",
            "database": "postgresql" if "postgresql" in connection.vendor else connection.vendor,
            "service": "associacao-julieta-barros",
        },
        status=http_status,
    )


class GoogleAuthThrottle(ScopedRateThrottle):
    scope = "anon"


@api_view(["POST"])
@throttle_classes([GoogleAuthThrottle])
def google_sync_view(request):
    """
    Valida token Google OAuth2 / Firebase ID Token no servidor, sincroniza ou cria
    o usuário com cargo padrão 'visitante' (preservando cargos atribuídos pela gestão)
    e emite um par JWT (SimpleJWT) assinado pelo Django.
    """
    payload = request.data if isinstance(request.data, dict) else {}
    bearer = _extract_bearer_token(request)
    raw_id_token = str(payload.get("id_token") or bearer or "").strip()
    raw_uid = str(payload.get("uid") or "").strip()

    # Suporte estrito para simulação de cargos em ambiente local de desenvolvimento
    if settings.DEBUG and (raw_uid.startswith("dev_") or bearer.startswith("dev_")):
        dev_key = raw_uid if raw_uid.startswith("dev_") else bearer
        dev_user = get_or_create_dev_user(dev_key)
        if dev_user is not None:
            perfil = _get_perfil_for_user(dev_user)
            refresh = RefreshToken.for_user(dev_user)
            serialized = MemberFrontendSerializer(perfil).data
            return Response(
                {
                    "user": serialized,
                    "role": perfil.frontend_role,
                    "access": str(refresh.access_token),
                    "refresh": str(refresh),
                }
            )

    # Caso já esteja autenticado por um SimpleJWT válido do próprio Django (ex: /auth/sync)
    if request.user and request.user.is_authenticated and not raw_id_token:
        perfil = _get_perfil_for_user(request.user)
        refresh = RefreshToken.for_user(request.user)
        serialized = MemberFrontendSerializer(perfil).data
        return Response(
            {
                "user": serialized,
                "role": perfil.frontend_role,
                "access": str(refresh.access_token),
                "refresh": str(refresh),
            }
        )

    # Em produção (e para qualquer login real), exige verificação criptográfica do ID Token Google
    claims = verify_external_google_token(raw_id_token)

    verified_email = str(claims.get("email") or "").strip().lower()
    email_verified = bool(claims.get("email_verified", False))
    verified_sub = str(claims.get("sub") or claims.get("user_id") or "").strip()

    if not verified_sub and not verified_email:
        raise ValidationError({"detail": "Token Google válido, porém sem identificador de conta."})
    if verified_email and not email_verified:
        return Response(
            {"detail": "Sua conta Google precisa ter um e-mail verificado."},
            status=status.HTTP_401_UNAUTHORIZED,
        )

    given_name = str(claims.get("given_name") or payload.get("first_name") or "").strip()
    family_name = str(claims.get("family_name") or payload.get("last_name") or "").strip()
    full_name = str(claims.get("name") or payload.get("display_name") or "").strip()
    if not given_name and full_name:
        parts = full_name.split()
        given_name = parts[0]
        family_name = " ".join(parts[1:]) if len(parts) > 1 else family_name
    picture = str(claims.get("picture") or payload.get("picture") or "").strip()[:500]

    with transaction.atomic():
        perfil = None
        if verified_sub:
            perfil = PerfilMembro.objects.select_related("user").filter(uid_externo=verified_sub).first()

        user = perfil.user if perfil else None
        if user is None and verified_email:
            user = User.objects.filter(email__iexact=verified_email).first()

        if user is None:
            base_username = (
                verified_email.split("@")[0] if verified_email else f"google_{verified_sub[:16]}"
            )[:120]
            username = base_username
            if User.objects.filter(username=username).exists():
                username = f"{base_username}_{uuid.uuid4().hex[:6]}"
            user = User.objects.create(
                username=username,
                email=verified_email,
                first_name=given_name[:150],
                last_name=family_name[:150],
            )
            user.set_unusable_password()
            user.save()
        else:
            updated_user_fields: list[str] = []
            if given_name and not user.first_name:
                user.first_name = given_name[:150]
                updated_user_fields.append("first_name")
            if family_name and not user.last_name:
                user.last_name = family_name[:150]
                updated_user_fields.append("last_name")
            if verified_email and not user.email:
                user.email = verified_email
                updated_user_fields.append("email")
            if updated_user_fields:
                user.save(update_fields=updated_user_fields)

        perfil, created = PerfilMembro.objects.get_or_create(
            user=user,
            defaults={
                "role": PerfilMembro.Cargo.ADMIN if user.is_superuser else PerfilMembro.Cargo.VISITANTE,
                "uid_externo": verified_sub,
                "foto_url": picture,
                "email_verificado": email_verified,
                "status_cooperativa": "ativo",
            },
        )

        if not created:
            perfil_updates: list[str] = []
            if verified_sub and perfil.uid_externo != verified_sub:
                perfil.uid_externo = verified_sub
                perfil_updates.append("uid_externo")
            if picture and perfil.foto_url != picture:
                perfil.foto_url = picture
                perfil_updates.append("foto_url")
            if email_verified and not perfil.email_verificado:
                perfil.email_verificado = True
                perfil_updates.append("email_verificado")
            if perfil_updates:
                perfil.save(update_fields=perfil_updates)

    if not perfil.ativo:
        return Response(
            {"detail": "Sua conta está desativada. Procure a equipe da associação."},
            status=status.HTTP_403_FORBIDDEN,
        )

    refresh = RefreshToken.for_user(user)
    serialized = MemberFrontendSerializer(perfil).data
    return Response(
        {
            "user": serialized,
            "role": perfil.frontend_role,
            "access": str(refresh.access_token),
            "refresh": str(refresh),
        }
    )


# ============================================================================
# MEMBROS, CONTATO WHATSAPP E GESTÃO DE CARGOS (RBAC ESTRITO)
# ============================================================================


@api_view(["GET"])
def members_list_view(request):
    _require_roles(request, {PerfilMembro.Cargo.ADMIN, PerfilMembro.Cargo.GESTOR})
    perfis = PerfilMembro.objects.select_related("user").filter(ativo=True).order_by("id")
    return Response(
        {
            "success": True,
            "members": MemberFrontendSerializer(perfis, many=True).data,
        }
    )


@api_view(["GET", "PATCH"])
def my_contact_settings_view(request):
    perfil = _require_roles(
        request,
        {
            PerfilMembro.Cargo.PRODUTOR,
            PerfilMembro.Cargo.GESTOR,
            PerfilMembro.Cargo.ADMIN,
        },
    )

    if request.method == "PATCH":
        data = request.data if isinstance(request.data, dict) else {}
        if "whatsapp" in data:
            digits = "".join(ch for ch in str(data.get("whatsapp") or "") if ch.isdigit())[:15]
            perfil.telefone_whatsapp = digits
        if "authorized" in data:
            perfil.whatsapp_autorizado = bool(data.get("authorized"))
        if "receiveContactsNow" in data:
            perfil.receber_contatos_agora = bool(data.get("receiveContactsNow"))
        if not perfil.telefone_whatsapp:
            perfil.whatsapp_autorizado = False
            perfil.receber_contatos_agora = False
        perfil.save(
            update_fields=[
                "telefone_whatsapp",
                "whatsapp_autorizado",
                "receber_contatos_agora",
            ]
        )

    return Response(
        {
            "success": True,
            "settings": {
                "whatsapp": perfil.telefone_whatsapp,
                "authorized": perfil.whatsapp_autorizado,
                "receiveContactsNow": perfil.receber_contatos_agora,
            },
        }
    )


@api_view(["PATCH"])
def update_member_role_view(request, identifier: str):
    actor = _require_roles(request, {PerfilMembro.Cargo.ADMIN, PerfilMembro.Cargo.GESTOR})
    data = request.data if isinstance(request.data, dict) else {}
    raw_target_role = str(data.get("role") or "").strip()
    if not raw_target_role:
        raise ValidationError({"detail": "O novo cargo ('role') é obrigatório."})

    new_backend_role = PerfilMembro.normalize_to_backend_role(raw_target_role)

    # Regra de isolamento RBAC: Gestores JAMAIS podem promover alguém a ADMIN nem alterar um ADMIN
    if new_backend_role == PerfilMembro.Cargo.ADMIN and actor.role != PerfilMembro.Cargo.ADMIN:
        raise PermissionDenied("A gestão não possui permissão para conceder cargo de Administrador.")

    target_perfil = None
    if identifier.isdigit():
        target_perfil = PerfilMembro.objects.select_related("user").filter(pk=int(identifier)).first()
    if target_perfil is None:
        target_perfil = (
            PerfilMembro.objects.select_related("user")
            .filter(Q(uid_externo=identifier) | Q(user__email__iexact=identifier))
            .first()
        )
    if target_perfil is None:
        return Response({"detail": "Membro não encontrado."}, status=status.HTTP_404_NOT_FOUND)

    if target_perfil.pk == actor.pk:
        raise PermissionDenied("Não é permitido alterar o próprio cargo.")

    if target_perfil.role == PerfilMembro.Cargo.ADMIN and actor.role != PerfilMembro.Cargo.ADMIN:
        raise PermissionDenied("A gestão não pode alterar o cargo de um Administrador Técnico.")

    previous_display = target_perfil.get_role_display()
    target_perfil.role = new_backend_role

    if "status" in data and isinstance(data["status"], str):
        target_perfil.status_cooperativa = data["status"][:20]
    if "stepText" in data and isinstance(data["stepText"], str):
        target_perfil.etapa_texto = data["stepText"][:120]
    if "trainingTarget" in data and isinstance(data["trainingTarget"], str):
        target_perfil.alvo_treinamento = data["trainingTarget"][:20]
    if "completedStepsCount" in data and isinstance(data["completedStepsCount"], int):
        target_perfil.etapas_concluidas = max(0, data["completedStepsCount"])
    if "totalStepsCount" in data and isinstance(data["totalStepsCount"], int):
        target_perfil.total_etapas = max(1, data["totalStepsCount"])
    if "lastActivityDate" in data and isinstance(data["lastActivityDate"], str):
        target_perfil.ultima_atividade = data["lastActivityDate"][:80]

    target_perfil.save()

    action_label = str(data.get("actionLabel") or "Alteração de Acesso")[:120]
    reason = str(data.get("reason") or "").strip()
    reason_suffix = f" Motivo: {reason}." if reason else ""
    _record_audit(
        actor,
        action_label,
        f"Cargo de '{target_perfil.user.get_full_name() or target_perfil.user.username}' alterado de "
        f"'{previous_display}' para '{target_perfil.get_role_display()}'.{reason_suffix}",
    )

    return Response(
        {
            "success": True,
            "member": MemberFrontendSerializer(target_perfil).data,
        }
    )


# ============================================================================
# PRODUTOS / CATÁLOGO ARTESANAL (CRUD + FLUXO EDITORIAL DE REVISÃO)
# ============================================================================


def _apply_product_image(produto: Produto, raw_image, uploaded_file) -> None:
    if uploaded_file is not None:
        if uploaded_file.size > 5 * 1024 * 1024:
            raise ValidationError({"image": "A imagem não pode ter mais de 5 MB."})
        produto.imagem = uploaded_file
        produto.imagem_url_externa = ""
        return

    if isinstance(raw_image, str):
        cleaned = raw_image.strip()
        if not cleaned:
            return
        if cleaned.startswith("data:image/"):
            try:
                produto.imagem = decode_base64_image(cleaned, prefix="peca")
                produto.imagem_url_externa = ""
            except DjangoValidationError as exc:
                raise ValidationError({"image": exc.messages[0]}) from exc
        elif cleaned.startswith(("http://", "https://", "/media/")):
            # Se já aponta para o arquivo atual em /media/, preserva o ImageField existente
            if produto.imagem and cleaned.endswith(produto.imagem.name):
                return
            produto.imagem_url_externa = cleaned[:600]


def _parse_decimal_price(raw_val) -> Decimal:
    try:
        dec = Decimal(str(raw_val))
    except (InvalidOperation, TypeError, ValueError) as exc:
        raise ValidationError({"price": "Informe um preço numérico válido."}) from exc
    if dec < 0:
        raise ValidationError({"price": "O preço não pode ser negativo."})
    return dec.quantize(Decimal("0.01"))


def _serializer_context_with_wishlist(request) -> dict:
    wishlisted_ids: set[int] = set()
    if request.user and request.user.is_authenticated:
        wishlisted_ids = set(
            DesejoVisitante.objects.filter(visitante__user=request.user).values_list(
                "produto_id", flat=True
            )
        )
    return {"request": request, "wishlisted_ids": wishlisted_ids}


class ProductsCollectionView(APIView):
    def get(self, request):
        base_qs = (
            Produto.objects.select_related("produtor__user")
            .annotate(desejos_total=Count("desejos", distinct=True))
            .order_by("-id")
        )
        if request.user and request.user.is_authenticated:
            perfil = _get_perfil_for_user(request.user)
            if perfil.role in (PerfilMembro.Cargo.ADMIN, PerfilMembro.Cargo.GESTOR):
                qs = base_qs
            elif perfil.role == PerfilMembro.Cargo.PRODUTOR:
                qs = base_qs.filter(Q(status=Produto.Status.PUBLICADO) | Q(produtor=perfil))
            else:
                qs = base_qs.filter(status=Produto.Status.PUBLICADO)
        else:
            qs = base_qs.filter(status=Produto.Status.PUBLICADO)

        serializer = ProductItemSerializer(
            qs, many=True, context=_serializer_context_with_wishlist(request)
        )
        return Response(serializer.data)

    def post(self, request):
        perfil = _require_roles(
            request,
            {
                PerfilMembro.Cargo.PRODUTOR,
                PerfilMembro.Cargo.GESTOR,
                PerfilMembro.Cargo.ADMIN,
            },
        )
        data = request.data
        title = str(data.get("title") or data.get("nome") or "").strip()
        if not title:
            raise ValidationError({"title": "O nome da peça é obrigatório."})

        technique = str(data.get("technique") or data.get("tecnica") or "Artesanato").strip()
        description = str(data.get("description") or data.get("descricao") or "").strip()
        category = (technique.split()[0] if technique else "Artesanato")[:100]
        price = _parse_decimal_price(data.get("price", data.get("preco", 0)))

        try:
            stock = max(0, int(data.get("stock", data.get("estoque", 1))))
        except (TypeError, ValueError) as exc:
            raise ValidationError({"stock": "Quantidade de estoque inválida."}) from exc

        is_available = bool(data.get("isAvailable", True)) and stock > 0

        produto = Produto(
            produtor=perfil,
            nome=title[:200],
            tecnica=technique[:150],
            descricao=description,
            categoria=category,
            preco=price,
            estoque=stock,
            disponivel=is_available,
            status=Produto.Status.EM_REVISAO,
        )
        uploaded_file = request.FILES.get("image") or request.FILES.get("imagem")
        _apply_product_image(produto, data.get("image"), uploaded_file)
        produto.save()

        _record_audit(
            perfil,
            "Cadastro de Peça",
            f"Peça '{produto.nome}' enviada para revisão da vitrine Rosa Mística.",
        )

        serialized = ProductItemSerializer(produto, context={"request": request}).data
        return Response({"product": serialized}, status=status.HTTP_201_CREATED)


class ProductDetailView(APIView):
    def _get_object(self, pk: int) -> Produto:
        produto = (
            Produto.objects.select_related("produtor__user")
            .annotate(desejos_total=Count("desejos", distinct=True))
            .filter(pk=pk)
            .first()
        )
        if produto is None:
            from django.http import Http404

            raise Http404("Peça não encontrada.")
        return produto

    def get(self, request, pk: int):
        produto = self._get_object(pk)
        if produto.status != Produto.Status.PUBLICADO:
            perfil = _require_authenticated_perfil(request)
            if (
                perfil.role not in (PerfilMembro.Cargo.ADMIN, PerfilMembro.Cargo.GESTOR)
                and produto.produtor_id != perfil.pk
            ):
                raise PermissionDenied("Você não tem permissão para visualizar esta peça.")
        return Response(ProductItemSerializer(produto, context={"request": request}).data)

    def patch(self, request, pk: int):
        perfil = _require_roles(
            request,
            {
                PerfilMembro.Cargo.PRODUTOR,
                PerfilMembro.Cargo.GESTOR,
                PerfilMembro.Cargo.ADMIN,
            },
        )
        produto = self._get_object(pk)
        is_manager = perfil.role in (PerfilMembro.Cargo.ADMIN, PerfilMembro.Cargo.GESTOR)

        if not is_manager and produto.produtor_id != perfil.pk:
            raise PermissionDenied("Você só pode editar peças cadastradas por você.")

        if not is_manager and produto.status == Produto.Status.EM_REVISAO:
            raise ValidationError(
                {"detail": "Peça em revisão pela gestão — edição bloqueada até a conclusão da análise."}
            )

        data = request.data
        editorial_changed = False

        if "title" in data or "nome" in data:
            new_title = str(data.get("title") or data.get("nome") or "").strip()
            if not new_title:
                raise ValidationError({"title": "O nome da peça não pode ficar vazio."})
            if new_title != produto.nome:
                produto.nome = new_title[:200]
                editorial_changed = True

        if "technique" in data or "tecnica" in data:
            new_tech = str(data.get("technique") or data.get("tecnica") or "").strip()
            if new_tech and new_tech != produto.tecnica:
                produto.tecnica = new_tech[:150]
                produto.categoria = (new_tech.split()[0] if new_tech else "Artesanato")[:100]
                editorial_changed = True

        if "description" in data or "descricao" in data:
            raw_desc = data.get("description") if "description" in data else data.get("descricao")
            new_desc = str(raw_desc or "").strip()
            if new_desc != produto.descricao:
                produto.descricao = new_desc
                editorial_changed = True

        if "price" in data or "preco" in data:
            raw_price = data.get("price") if "price" in data else data.get("preco")
            new_price = _parse_decimal_price(raw_price)
            if new_price != produto.preco:
                produto.preco = new_price
                editorial_changed = True

        if "stock" in data or "estoque" in data:
            raw_stock = data.get("stock") if "stock" in data else data.get("estoque")
            try:
                produto.estoque = max(0, int(raw_stock))
            except (TypeError, ValueError) as exc:
                raise ValidationError({"stock": "Quantidade de estoque inválida."}) from exc

        if "isAvailable" in data or "disponivel" in data:
            raw_avail = data.get("isAvailable") if "isAvailable" in data else data.get("disponivel")
            produto.disponivel = bool(raw_avail) and produto.estoque > 0
        elif "stock" in data or "estoque" in data:
            produto.disponivel = produto.estoque > 0

        uploaded_file = request.FILES.get("image") or request.FILES.get("imagem")
        if uploaded_file is not None or "image" in data:
            _apply_product_image(produto, data.get("image"), uploaded_file)
            editorial_changed = True

        if not is_manager and editorial_changed and produto.status == Produto.Status.AJUSTE_SOLICITADO:
            produto.status = Produto.Status.EM_REVISAO
            produto.feedback_ajuste = ""

        produto.save()
        return Response({"product": ProductItemSerializer(produto, context={"request": request}).data})

    def delete(self, request, pk: int):
        perfil = _require_roles(
            request,
            {
                PerfilMembro.Cargo.PRODUTOR,
                PerfilMembro.Cargo.GESTOR,
                PerfilMembro.Cargo.ADMIN,
            },
        )
        produto = self._get_object(pk)
        is_manager = perfil.role in (PerfilMembro.Cargo.ADMIN, PerfilMembro.Cargo.GESTOR)

        if not is_manager and produto.produtor_id != perfil.pk:
            raise PermissionDenied("Você só pode excluir peças cadastradas por você.")
        if not is_manager and produto.status == Produto.Status.EM_REVISAO:
            raise ValidationError(
                {"detail": "Peça em revisão pela gestão — exclusão bloqueada até a conclusão da análise."}
            )

        nome_peca = produto.nome
        produto.delete()
        _record_audit(perfil, "Exclusão de Peça", f"Peça '{nome_peca}' removida do catálogo.")
        return Response(status=status.HTTP_204_NO_CONTENT)


@api_view(["POST"])
def approve_product_view(request, pk: int):
    actor = _require_roles(request, {PerfilMembro.Cargo.ADMIN, PerfilMembro.Cargo.GESTOR})
    produto = Produto.objects.select_related("produtor__user").filter(pk=pk).first()
    if produto is None:
        return Response({"detail": "Peça não encontrada."}, status=status.HTTP_404_NOT_FOUND)

    produto.status = Produto.Status.PUBLICADO
    produto.feedback_ajuste = ""
    produto.save(update_fields=["status", "feedback_ajuste", "atualizado_em"])

    _record_audit(
        actor,
        "Aprovação de Peça",
        f"Peça '{produto.nome}' aprovada e publicada na vitrine Rosa Mística.",
    )
    return Response({"product": ProductItemSerializer(produto, context={"request": request}).data})


@api_view(["POST"])
def request_product_adjustment_view(request, pk: int):
    actor = _require_roles(request, {PerfilMembro.Cargo.ADMIN, PerfilMembro.Cargo.GESTOR})
    produto = Produto.objects.select_related("produtor__user").filter(pk=pk).first()
    if produto is None:
        return Response({"detail": "Peça não encontrada."}, status=status.HTTP_404_NOT_FOUND)

    reason = str((request.data or {}).get("reason") or "").strip()
    if not reason:
        raise ValidationError({"reason": "Informe o motivo do ajuste solicitado."})

    produto.status = Produto.Status.AJUSTE_SOLICITADO
    produto.feedback_ajuste = reason
    produto.save(update_fields=["status", "feedback_ajuste", "atualizado_em"])

    _record_audit(
        actor,
        "Pedido de Ajuste",
        f"Ajuste solicitado na peça '{produto.nome}': {reason}",
    )
    return Response({"product": ProductItemSerializer(produto, context={"request": request}).data})


@api_view(["POST"])
def register_product_contact_view(request, pk: int):
    updated = Produto.objects.filter(pk=pk, status=Produto.Status.PUBLICADO).update(
        contatos_recebidos=F("contatos_recebidos") + 1
    )
    if not updated:
        return Response({"detail": "Peça não encontrada."}, status=status.HTTP_404_NOT_FOUND)
    return Response({"success": True})


def _anonymize_visitor_label(perfil: PerfilMembro, index_num: int) -> str:
    """Formata identificação amigável e segura (LGPD): apenas primeiro nome + inicial do sobrenome."""
    first = (perfil.user.first_name or "").strip()
    last = (perfil.user.last_name or "").strip()
    if first and last:
        return f"{first} {last[0].upper()}."
    if first:
        return first
    return f"Visitante #{index_num}"


@api_view(["GET"])
def my_wishlist_view(request):
    perfil = _require_authenticated_perfil(request)
    product_ids = list(
        DesejoVisitante.objects.filter(
            visitante=perfil,
            produto__status=Produto.Status.PUBLICADO,
        )
        .order_by("-criado_em")
        .values_list("produto_id", flat=True)
    )
    return Response(
        {
            "success": True,
            "productIds": product_ids,
            "count": len(product_ids),
        }
    )


@api_view(["POST", "DELETE"])
def toggle_product_wishlist_view(request, pk: int):
    perfil = _require_authenticated_perfil(request)
    produto = Produto.objects.filter(pk=pk, status=Produto.Status.PUBLICADO).first()
    if produto is None:
        return Response(
            {"detail": "Peça não encontrada ou indisponível na vitrine pública."},
            status=status.HTTP_404_NOT_FOUND,
        )

    if request.method == "DELETE":
        DesejoVisitante.objects.filter(visitante=perfil, produto=produto).delete()
        wishlisted = False
    else:
        action = str((request.data or {}).get("action") or "").strip().lower()
        existing = DesejoVisitante.objects.filter(visitante=perfil, produto=produto).first()
        if action == "add":
            if existing is None:
                DesejoVisitante.objects.create(visitante=perfil, produto=produto)
            wishlisted = True
        elif action == "remove":
            if existing is not None:
                existing.delete()
            wishlisted = False
        else:
            if existing is not None:
                existing.delete()
                wishlisted = False
            else:
                DesejoVisitante.objects.create(visitante=perfil, produto=produto)
                wishlisted = True

    wishlist_count = DesejoVisitante.objects.filter(produto=produto).count()
    my_ids = list(
        DesejoVisitante.objects.filter(
            visitante=perfil,
            produto__status=Produto.Status.PUBLICADO,
        )
        .order_by("-criado_em")
        .values_list("produto_id", flat=True)
    )
    return Response(
        {
            "success": True,
            "wishlisted": wishlisted,
            "wishlistCount": wishlist_count,
            "productIds": my_ids,
        }
    )


@api_view(["GET"])
def producer_wishlist_summary_view(request):
    """
    Retorna para o produtor (ou gestão) a quantidade total de desejos nas suas peças
    e quantos desejos cada visitante colocou (agrupado por visitante e anonimizado conforme LGPD).
    """
    perfil = _require_roles(
        request,
        {
            PerfilMembro.Cargo.PRODUTOR,
            PerfilMembro.Cargo.GESTOR,
            PerfilMembro.Cargo.ADMIN,
        },
    )

    only_mine = perfil.role == PerfilMembro.Cargo.PRODUTOR or (
        str(request.query_params.get("mine", "")).lower() in ("1", "true", "yes")
    )

    desejos_qs = DesejoVisitante.objects.select_related(
        "visitante__user", "produto"
    ).filter(produto__status=Produto.Status.PUBLICADO)

    if only_mine:
        desejos_qs = desejos_qs.filter(produto__produtor=perfil)

    grouped: dict[int, dict] = {}
    total_wishes = 0

    for item in desejos_qs.order_by("-criado_em"):
        total_wishes += 1
        vid = item.visitante_id
        if vid not in grouped:
            grouped[vid] = {
                "visitorId": f"v_{vid}",
                "visitorLabel": _anonymize_visitor_label(item.visitante, len(grouped) + 1),
                "wishesCount": 0,
                "pieceTitles": [],
                "lastAddedAt": item.criado_em.strftime("%d/%m/%Y às %H:%M"),
            }
        grouped[vid]["wishesCount"] += 1
        if item.produto.nome not in grouped[vid]["pieceTitles"]:
            grouped[vid]["pieceTitles"].append(item.produto.nome)

    by_visitor = sorted(
        grouped.values(),
        key=lambda entry: (-entry["wishesCount"], entry["visitorLabel"]),
    )

    return Response(
        {
            "success": True,
            "totalWishes": total_wishes,
            "visitorsCount": len(by_visitor),
            "byVisitor": by_visitor,
        }
    )


@api_view(["GET"])
def o2o_indicators_view(request):
    """
    Indicadores Agregados O2O (Lista de Desejos x Procuras no WhatsApp) com custo zero
    de armazenamento extra, agrupados por técnica artesanal e por peça.
    """
    perfil = _require_roles(
        request,
        {
            PerfilMembro.Cargo.PRODUTOR,
            PerfilMembro.Cargo.GESTOR,
            PerfilMembro.Cargo.ADMIN,
        },
    )

    requested_scope = str(request.query_params.get("scope") or "").strip().lower()
    is_manager = perfil.role in (PerfilMembro.Cargo.ADMIN, PerfilMembro.Cargo.GESTOR)
    if requested_scope == "association":
        scope = "association"
    elif requested_scope == "mine":
        scope = "mine"
    else:
        scope = "association" if is_manager else "mine"

    qs = (
        Produto.objects.select_related("produtor__user")
        .annotate(desejos_total=Count("desejos", distinct=True))
        .filter(status=Produto.Status.PUBLICADO)
    )

    # Produtores enxergam estritamente suas próprias peças no escopo 'mine' e no ranking de peças;
    # no escopo 'association', veem apenas médias/totais agregados por técnica (sem expor peças alheias).
    if scope == "mine" or not is_manager:
        piece_qs = qs.filter(produtor=perfil)
    else:
        piece_qs = qs

    technique_qs = qs if (is_manager and scope == "association") or (scope == "association") else qs.filter(produtor=perfil)

    tech_map: dict[str, dict] = {}
    summary_wishes = 0
    summary_contacts = 0
    summary_pieces = 0

    for prod in technique_qs:
        tecnica = (prod.tecnica or prod.categoria or "Artesanato").strip() or "Artesanato"
        wishes = int(getattr(prod, "desejos_total", 0) or 0)
        contacts = int(prod.contatos_recebidos or 0)
        is_avail = bool(prod.disponivel and prod.estoque > 0)

        summary_pieces += 1
        summary_wishes += wishes
        summary_contacts += contacts

        if tecnica not in tech_map:
            tech_map[tecnica] = {
                "technique": tecnica,
                "piecesCount": 0,
                "availablePiecesCount": 0,
                "totalWishes": 0,
                "totalWhatsappContacts": 0,
            }
        entry = tech_map[tecnica]
        entry["piecesCount"] += 1
        if is_avail:
            entry["availablePiecesCount"] += 1
        entry["totalWishes"] += wishes
        entry["totalWhatsappContacts"] += contacts

    by_technique = []
    for entry in tech_map.values():
        w = entry["totalWishes"]
        c = entry["totalWhatsappContacts"]
        entry["whatsappPerWishRatio"] = round(c / w, 2) if w > 0 else float(c)
        entry["totalEngagement"] = w + c
        by_technique.append(entry)

    by_technique.sort(key=lambda item: (-item["totalEngagement"], -item["totalWishes"], item["technique"]))

    top_pieces = []
    for prod in piece_qs:
        w = int(getattr(prod, "desejos_total", 0) or 0)
        c = int(prod.contatos_recebidos or 0)
        top_pieces.append(
            {
                "id": prod.pk,
                "title": prod.nome,
                "technique": (prod.tecnica or prod.categoria or "Artesanato").strip() or "Artesanato",
                "artist": prod.produtor.user.get_full_name().strip() or prod.produtor.user.username,
                "price": float(prod.preco),
                "stock": prod.estoque,
                "isAvailable": bool(prod.disponivel and prod.estoque > 0),
                "wishlistCount": w,
                "contactsCount": c,
                "totalEngagement": w + c,
            }
        )

    top_pieces.sort(key=lambda item: (-item["totalEngagement"], -item["contactsCount"], -item["wishlistCount"], item["title"]))

    return Response(
        {
            "success": True,
            "scope": scope,
            "sqlViews": ["vw_indicadores_o2o_tecnica", "vw_indicadores_o2o_peca"],
            "summary": {
                "totalPublishedPieces": summary_pieces,
                "totalWishes": summary_wishes,
                "totalWhatsappContacts": summary_contacts,
                "whatsappPerWishRatio": round(summary_contacts / summary_wishes, 2)
                if summary_wishes > 0
                else float(summary_contacts),
            },
            "byTechnique": by_technique,
            "topPieces": top_pieces[:15],
        }
    )


# ============================================================================
# EVENTOS, AVISOS, CHAMADOS (TICKETS), AUDITORIA E SEÇÕES DA ASSOCIAÇÃO
# ============================================================================


def _parse_local_event_datetime(raw_date: str, raw_time: str) -> datetime | None:
    if not raw_date:
        return None
    time_part = (raw_time or "23:59").strip()[:5]
    if len(time_part) == 4 and ":" in time_part:
        time_part = f"0{time_part}"
    try:
        parsed = datetime.fromisoformat(f"{raw_date.strip()}T{time_part}:00")
    except ValueError:
        return None
    if timezone.is_naive(parsed):
        parsed = timezone.make_aware(parsed, timezone.get_current_timezone())
    return parsed


def _purge_expired_events() -> int:
    """Remove automaticamente do banco qualquer evento cuja data e horário já tenham passado."""
    now = timezone.now()
    deleted_count, _ = Evento.objects.filter(data_hora__lte=now).delete()
    return deleted_count


def _filter_active_json_events(items: list) -> tuple[list, bool]:
    now = timezone.now()
    kept = []
    changed = False
    for item in items:
        if not isinstance(item, dict):
            continue
        raw_date = str(item.get("date") or "").strip()
        raw_time = str(item.get("time") or "23:59").strip()
        # Só filtra automaticamente datas ISO (YYYY-MM-DD) que possuem horário exato
        if len(raw_date) == 10 and raw_date[4] == "-" and raw_date[7] == "-":
            dt = _parse_local_event_datetime(raw_date, raw_time)
            if dt is not None and dt <= now:
                changed = True
                continue
        kept.append(item)
    return kept, changed


class EventsCollectionView(APIView):
    def get(self, request):
        _purge_expired_events()
        eventos = Evento.objects.filter(ativo=True).order_by("data_hora", "-id")
        return Response(FrontendEventSerializer(eventos, many=True, context={"request": request}).data)

    def post(self, request):
        actor = _require_roles(request, {PerfilMembro.Cargo.ADMIN, PerfilMembro.Cargo.GESTOR})
        _purge_expired_events()
        data = request.data if isinstance(request.data, dict) else {}
        titulo = str(data.get("title") or data.get("titulo") or "").strip()
        if not titulo:
            raise ValidationError({"title": "O título do evento é obrigatório."})

        raw_date = str(data.get("date") or "").strip()
        raw_time = str(data.get("time") or "09:00").strip()
        raw_dt = str(data.get("data_hora") or "").strip()

        if raw_dt:
            try:
                parsed_dt = datetime.fromisoformat(raw_dt)
            except ValueError as exc:
                raise ValidationError({"data_hora": "Data/hora inválida."}) from exc
        elif raw_date:
            parsed_dt = _parse_local_event_datetime(raw_date, raw_time)
            if parsed_dt is None:
                raise ValidationError({"date": "Data ou horário inválido."})
        else:
            parsed_dt = timezone.now()

        if timezone.is_naive(parsed_dt):
            parsed_dt = timezone.make_aware(parsed_dt, timezone.get_current_timezone())

        evento = Evento.objects.create(
            titulo=titulo[:200],
            tipo=str(data.get("type") or data.get("tipo") or "Oficina").strip()[:50],
            descricao=str(
                data.get("description")
                or data.get("descricao")
                or "Evento presencial na Associação Julieta Barros."
            ).strip(),
            data_hora=parsed_dt,
            local=str(
                data.get("location")
                or data.get("local")
                or "Espaço Comunitário · Associação Julieta Barros"
            ).strip()[:255],
            instrutor=str(data.get("instructor") or "Associação Julieta Barros").strip()[:150],
            vagas=str(data.get("vacancies") or "Vagas abertas · Presencial").strip()[:100],
            ativo=True,
        )
        _record_audit(actor, "Novo Evento", f"Evento '{evento.titulo}' adicionado à agenda.")
        return Response(
            FrontendEventSerializer(evento, context={"request": request}).data,
            status=status.HTTP_201_CREATED,
        )


class EventDetailView(APIView):
    def delete(self, request, pk: int):
        actor = _require_roles(request, {PerfilMembro.Cargo.ADMIN, PerfilMembro.Cargo.GESTOR})
        evento = Evento.objects.filter(pk=pk).first()
        if evento is None:
            return Response({"detail": "Evento não encontrado."}, status=status.HTTP_404_NOT_FOUND)

        titulo = evento.titulo
        evento.delete()

        # Mantém seções JSON sincronizadas caso o mesmo ID exista lá
        for chave in ("events", "publicEvents"):
            sec = SecaoCooperativa.objects.filter(chave=chave).first()
            if sec and isinstance(sec.dados, list):
                filtered = [item for item in sec.dados if not (isinstance(item, dict) and item.get("id") == pk)]
                if len(filtered) != len(sec.dados):
                    sec.dados = filtered
                    sec.save(update_fields=["dados", "atualizado_em"])

        _record_audit(actor, "Exclusão de Evento", f"Evento '{titulo}' removido da agenda.")
        return Response(status=status.HTTP_204_NO_CONTENT)


@api_view(["GET", "POST"])
def announcements_view(request):
    if request.method == "GET":
        avisos = Aviso.objects.filter(ativo=True).order_by("-id")
        return Response(AvisoFrontendSerializer(avisos, many=True).data)

    actor = _require_roles(request, {PerfilMembro.Cargo.ADMIN, PerfilMembro.Cargo.GESTOR})
    data = request.data if isinstance(request.data, dict) else {}
    titulo = str(data.get("title") or "").strip()
    conteudo = str(data.get("content") or "").strip()
    if not titulo or not conteudo:
        raise ValidationError({"detail": "Título e conteúdo do aviso são obrigatórios."})

    aviso = Aviso.objects.create(
        titulo=titulo[:200],
        categoria=str(data.get("category") or "Aviso")[:30],
        resumo=str(data.get("summary") or conteudo[:160]),
        conteudo=conteudo,
        autor=_actor_label(actor),
        data_exibicao=timezone.localtime().strftime("%d/%m/%Y"),
    )
    _record_audit(actor, "Novo Aviso", f"Aviso '{aviso.titulo}' publicado.")
    return Response(AvisoFrontendSerializer(aviso).data, status=status.HTTP_201_CREATED)


@api_view(["GET", "POST"])
def tickets_collection_view(request):
    perfil = _require_authenticated_perfil(request)
    if perfil.role == PerfilMembro.Cargo.VISITANTE:
        raise PermissionDenied("Visitantes não acessam o painel interno de chamados.")

    if request.method == "GET":
        if perfil.role == PerfilMembro.Cargo.ADMIN:
            qs = Chamado.objects.all()
        elif perfil.role == PerfilMembro.Cargo.GESTOR:
            qs = Chamado.objects.filter(Q(categoria="produtor") | Q(autor=perfil))
        else:
            qs = Chamado.objects.filter(autor=perfil)
        return Response(ChamadoFrontendSerializer(qs, many=True).data)

    data = request.data if isinstance(request.data, dict) else {}
    titulo = str(data.get("title") or "").strip()
    if not titulo:
        raise ValidationError({"title": "O assunto do chamado é obrigatório."})

    chamado = Chamado.objects.create(
        autor=perfil,
        autor_nome=str(data.get("author") or _actor_label(perfil))[:150],
        autor_cargo=perfil.frontend_role,
        categoria="tecnico" if str(data.get("category")) == "tecnico" else "produtor",
        titulo=titulo[:200],
        tela_origem=str(data.get("screen") or "")[:120],
        status="aberto",
        status_exibicao=str(data.get("displayStatus") or "Aguardando resposta")[:40],
        mensagens=data.get("messages") if isinstance(data.get("messages"), list) else [],
    )
    return Response(ChamadoFrontendSerializer(chamado).data, status=status.HTTP_201_CREATED)


@api_view(["PATCH"])
def ticket_status_view(request, pk: int):
    actor = _require_roles(request, {PerfilMembro.Cargo.ADMIN, PerfilMembro.Cargo.GESTOR})
    chamado = Chamado.objects.filter(pk=pk).first()
    if chamado is None:
        return Response({"detail": "Chamado não encontrado."}, status=status.HTTP_404_NOT_FOUND)

    new_status = str((request.data or {}).get("status") or "").strip()
    if new_status not in ("aberto", "fechado"):
        raise ValidationError({"status": "Status inválido. Use 'aberto' ou 'fechado'."})

    chamado.status = new_status
    chamado.status_exibicao = "Resolvido" if new_status == "fechado" else "Estamos vendo"
    chamado.save(update_fields=["status", "status_exibicao", "atualizado_em"])
    return Response(ChamadoFrontendSerializer(chamado).data)


@api_view(["GET"])
def audit_logs_view(request):
    _require_roles(request, {PerfilMembro.Cargo.ADMIN, PerfilMembro.Cargo.GESTOR})
    logs = LogAuditoria.objects.all()[:200]
    return Response(
        {
            "success": True,
            "logs": LogAuditoriaFrontendSerializer(logs, many=True).data,
        }
    )


def _sanitize_site_content_media(site_content: dict, request) -> dict:
    """Converte Data URLs de fotos da equipe/galeria em arquivos reais em /media/galeria/."""
    cleaned = dict(site_content)
    team_photo = cleaned.get("teamPhoto")
    if isinstance(team_photo, str) and team_photo.startswith("data:image/"):
        try:
            cleaned["teamPhoto"] = persist_data_url_in_storage(team_photo, subfolder="galeria", request=request)
        except DjangoValidationError as exc:
            raise ValidationError({"teamPhoto": exc.messages[0]}) from exc

    gallery = cleaned.get("galleryPhotos")
    if isinstance(gallery, list):
        next_gallery = []
        for item in gallery:
            if not isinstance(item, dict):
                continue
            photo_copy = dict(item)
            url = photo_copy.get("url")
            if isinstance(url, str) and url.startswith("data:image/"):
                try:
                    photo_copy["url"] = persist_data_url_in_storage(url, subfolder="galeria", request=request)
                except DjangoValidationError as exc:
                    raise ValidationError({"galleryPhotos": exc.messages[0]}) from exc
            next_gallery.append(photo_copy)
        cleaned["galleryPhotos"] = next_gallery
    return cleaned


@api_view(["GET"])
def cooperative_store_get_view(request):
    """
    Retorna seções públicas da vitrine para visitantes e inclui seções internas
    apenas para membros autenticados com permissão adequada.
    """
    is_manager = False
    is_member = False
    if request.user and request.user.is_authenticated:
        perfil = _get_perfil_for_user(request.user)
        is_manager = perfil.role in (PerfilMembro.Cargo.ADMIN, PerfilMembro.Cargo.GESTOR)
        is_member = perfil.role != PerfilMembro.Cargo.VISITANTE

    _purge_expired_events()
    public_keys = {"siteContent", "publicEvents", "events", "announcements"}
    sections = SecaoCooperativa.objects.all()
    store_payload: dict = {}

    for sec in sections:
        if sec.chave in ("events", "publicEvents") and isinstance(sec.dados, list):
            kept, changed = _filter_active_json_events(sec.dados)
            if changed:
                sec.dados = kept
                sec.save(update_fields=["dados", "atualizado_em"])
            store_payload[sec.chave] = kept
        elif sec.chave in public_keys:
            store_payload[sec.chave] = sec.dados
        elif sec.chave == "tickets" and is_member:
            store_payload[sec.chave] = sec.dados
        elif sec.chave in {"trash", "promotions"} and is_manager:
            store_payload[sec.chave] = sec.dados

    # Caso ainda não haja seção JSON gravada, hidrata eventos/avisos a partir das tabelas relacionais
    if "events" not in store_payload:
        eventos = Evento.objects.filter(ativo=True).order_by("data_hora", "-id")
        if eventos.exists():
            store_payload["events"] = FrontendEventSerializer(
                eventos, many=True, context={"request": request}
            ).data

    if "announcements" not in store_payload:
        avisos = Aviso.objects.filter(ativo=True).order_by("-id")
        if avisos.exists():
            store_payload["announcements"] = AvisoFrontendSerializer(avisos, many=True).data

    return Response({"success": True, "store": store_payload})


@api_view(["PUT"])
def cooperative_store_put_section_view(request, section: str):
    if section not in ALLOWED_STORE_SECTIONS:
        raise ValidationError({"detail": f"Seção '{section}' não reconhecida."})

    if section == "tickets":
        perfil = _require_roles(
            request,
            {
                PerfilMembro.Cargo.PRODUTOR,
                PerfilMembro.Cargo.GESTOR,
                PerfilMembro.Cargo.ADMIN,
            },
        )
    else:
        perfil = _require_roles(
            request,
            {PerfilMembro.Cargo.GESTOR, PerfilMembro.Cargo.ADMIN},
        )

    body = request.data if isinstance(request.data, dict) else {}
    section_value = body.get("data")

    if section == "siteContent" and isinstance(section_value, dict):
        section_value = _sanitize_site_content_media(section_value, request=request)

    obj, _ = SecaoCooperativa.objects.update_or_create(
        chave=section,
        defaults={"dados": section_value},
    )
    _record_audit(perfil, "Atualização Institucional", f"Seção '{section}' atualizada no servidor.")
    return Response({"success": True, "section": obj.chave, "data": obj.dados})
