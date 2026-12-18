from __future__ import annotations

from rest_framework import serializers

from .models import Aviso, Chamado, DesejoVisitante, Evento, LogAuditoria, PerfilMembro, Produto


def _build_media_url(image_field, fallback_url: str = "", request=None) -> str:
    if image_field and getattr(image_field, "name", ""):
        try:
            url = image_field.url
            if request is not None:
                return request.build_absolute_uri(url)
            return url
        except ValueError:
            pass
    return fallback_url or ""


def _resolve_artist_name(perfil: PerfilMembro) -> str:
    full_name = perfil.user.get_full_name().strip()
    if full_name:
        return full_name
    if perfil.user.first_name:
        return perfil.user.first_name.strip()
    return perfil.user.username


class PerfilMembroSerializer(serializers.ModelSerializer):
    role_frontend = serializers.ReadOnlyField(source="frontend_role")
    nome = serializers.SerializerMethodField()

    class Meta:
        model = PerfilMembro
        fields = (
            "id",
            "user",
            "nome",
            "role",
            "role_frontend",
            "foto_url",
            "ativo",
            "receber_contatos_agora",
        )

    def get_nome(self, obj: PerfilMembro) -> str:
        return _resolve_artist_name(obj)


class MemberFrontendSerializer(serializers.ModelSerializer):
    numericId = serializers.IntegerField(source="id", read_only=True)
    uid = serializers.SerializerMethodField()
    email = serializers.EmailField(source="user.email", read_only=True)
    first_name = serializers.CharField(source="user.first_name", read_only=True)
    last_name = serializers.CharField(source="user.last_name", read_only=True)
    display_name = serializers.SerializerMethodField()
    picture = serializers.CharField(source="foto_url", read_only=True)
    role = serializers.ReadOnlyField(source="frontend_role")
    cooperative_status = serializers.CharField(source="status_cooperativa", read_only=True)
    stepText = serializers.CharField(source="etapa_texto", read_only=True)
    trainingTarget = serializers.SerializerMethodField()
    completedStepsCount = serializers.IntegerField(source="etapas_concluidas", read_only=True)
    totalStepsCount = serializers.IntegerField(source="total_etapas", read_only=True)
    completedAt = serializers.CharField(source="concluido_em", read_only=True)
    lastActivityDate = serializers.CharField(source="ultima_atividade", read_only=True)
    practicedItems = serializers.JSONField(source="itens_praticados", read_only=True)

    class Meta:
        model = PerfilMembro
        fields = (
            "id",
            "numericId",
            "uid",
            "email",
            "first_name",
            "last_name",
            "display_name",
            "picture",
            "role",
            "cooperative_status",
            "stepText",
            "trainingTarget",
            "completedStepsCount",
            "totalStepsCount",
            "completedAt",
            "lastActivityDate",
            "practicedItems",
        )

    def get_uid(self, obj: PerfilMembro) -> str:
        return obj.uid_externo or f"django_{obj.user_id}"

    def get_display_name(self, obj: PerfilMembro) -> str:
        return _resolve_artist_name(obj)

    def get_trainingTarget(self, obj: PerfilMembro) -> str | None:
        return obj.alvo_treinamento or None


class ProdutoSerializer(serializers.ModelSerializer):
    """Serializer retrocompatível (/api/produtos/) enriquecido com dados públicos seguros do produtor."""

    produtor_nome = serializers.SerializerMethodField()
    produtor_foto = serializers.CharField(source="produtor.foto_url", read_only=True)
    produtor_disponivel = serializers.SerializerMethodField()
    produtor_whatsapp = serializers.SerializerMethodField()
    imagem_resolvida = serializers.SerializerMethodField()
    desejos_count = serializers.SerializerMethodField()

    class Meta:
        model = Produto
        fields = (
            "id",
            "nome",
            "tecnica",
            "descricao",
            "categoria",
            "preco",
            "estoque",
            "disponivel",
            "status",
            "imagem",
            "imagem_resolvida",
            "produtor",
            "produtor_nome",
            "produtor_foto",
            "produtor_disponivel",
            "produtor_whatsapp",
            "contatos_recebidos",
            "desejos_count",
        )

    def get_produtor_nome(self, obj: Produto) -> str:
        return _resolve_artist_name(obj.produtor)

    def get_produtor_disponivel(self, obj: Produto) -> bool:
        return bool(
            obj.produtor.ativo
            and obj.produtor.whatsapp_autorizado
            and obj.produtor.receber_contatos_agora
            and obj.produtor.telefone_whatsapp.strip()
        )

    def get_produtor_whatsapp(self, obj: Produto) -> str:
        if self.get_produtor_disponivel(obj):
            return obj.produtor.telefone_whatsapp.strip()
        return ""

    def get_imagem_resolvida(self, obj: Produto) -> str:
        request = self.context.get("request")
        return _build_media_url(obj.imagem, obj.imagem_url_externa, request=request)

    def get_desejos_count(self, obj: Produto) -> int:
        annotated = getattr(obj, "desejos_total", None)
        if annotated is not None:
            return int(annotated)
        return obj.desejos.count()


class ProductItemSerializer(serializers.ModelSerializer):
    """Serializer alinhado 1:1 com a interface TypeScript `ProductItem` do Frontend."""

    title = serializers.CharField(source="nome")
    technique = serializers.SerializerMethodField()
    description = serializers.CharField(source="descricao", allow_blank=True, required=False)
    image = serializers.SerializerMethodField()
    isAvailable = serializers.SerializerMethodField()
    stock = serializers.IntegerField(source="estoque")
    price = serializers.FloatField(source="preco")
    artist = serializers.SerializerMethodField()
    artistPhoto = serializers.SerializerMethodField()
    ownerUid = serializers.SerializerMethodField()
    ownerEmail = serializers.SerializerMethodField()
    adjustmentFeedback = serializers.SerializerMethodField()
    contactsCount = serializers.IntegerField(source="contatos_recebidos", read_only=True)
    wishlistCount = serializers.SerializerMethodField()
    isWishlisted = serializers.SerializerMethodField()
    isTraining = serializers.SerializerMethodField()
    sellerWhatsapp = serializers.SerializerMethodField()
    sellerAvailable = serializers.SerializerMethodField()
    createdAt = serializers.DateTimeField(source="criado_em", read_only=True)
    updatedAt = serializers.DateTimeField(source="atualizado_em", read_only=True)

    class Meta:
        model = Produto
        fields = (
            "id",
            "title",
            "technique",
            "description",
            "image",
            "isAvailable",
            "stock",
            "price",
            "artist",
            "artistPhoto",
            "ownerUid",
            "ownerEmail",
            "status",
            "adjustmentFeedback",
            "contactsCount",
            "wishlistCount",
            "isWishlisted",
            "isTraining",
            "sellerWhatsapp",
            "sellerAvailable",
            "createdAt",
            "updatedAt",
        )

    def get_technique(self, obj: Produto) -> str:
        return obj.tecnica or obj.categoria or "Artesanato"

    def get_image(self, obj: Produto) -> str:
        request = self.context.get("request")
        return _build_media_url(obj.imagem, obj.imagem_url_externa, request=request)

    def get_isAvailable(self, obj: Produto) -> bool:
        return bool(obj.disponivel and obj.estoque > 0)

    def get_artist(self, obj: Produto) -> str:
        return _resolve_artist_name(obj.produtor)

    def get_artistPhoto(self, obj: Produto) -> str | None:
        return obj.produtor.foto_url or None

    def get_ownerUid(self, obj: Produto) -> str:
        return obj.produtor.uid_externo or f"django_{obj.produtor.user_id}"

    def get_ownerEmail(self, obj: Produto) -> str | None:
        request = self.context.get("request")
        if request and getattr(request, "user", None) and request.user.is_authenticated:
            return obj.produtor.user.email or None
        return None

    def get_adjustmentFeedback(self, obj: Produto) -> str | None:
        return obj.feedback_ajuste or None

    def get_wishlistCount(self, obj: Produto) -> int:
        annotated = getattr(obj, "desejos_total", None)
        if annotated is not None:
            return int(annotated)
        return obj.desejos.count()

    def get_isWishlisted(self, obj: Produto) -> bool:
        wishlisted_ids: set[int] | None = self.context.get("wishlisted_ids")
        if wishlisted_ids is not None:
            return obj.pk in wishlisted_ids
        request = self.context.get("request")
        if request and getattr(request, "user", None) and request.user.is_authenticated:
            return DesejoVisitante.objects.filter(
                visitante__user=request.user,
                produto_id=obj.pk,
            ).exists()
        return False

    def get_isTraining(self, obj: Produto) -> bool:
        return False

    def get_sellerAvailable(self, obj: Produto) -> bool:
        return bool(
            obj.produtor.ativo
            and obj.produtor.whatsapp_autorizado
            and obj.produtor.receber_contatos_agora
            and obj.produtor.telefone_whatsapp.strip()
        )

    def get_sellerWhatsapp(self, obj: Produto) -> str | None:
        if self.get_sellerAvailable(obj):
            return obj.produtor.telefone_whatsapp.strip()
        return None


class EventoSerializer(serializers.ModelSerializer):
    """Serializer retrocompatível (/api/eventos/) com campos extras de agenda comunitária."""

    class Meta:
        model = Evento
        fields = (
            "id",
            "titulo",
            "tipo",
            "descricao",
            "data_hora",
            "local",
            "instrutor",
            "vagas",
            "ativo",
            "imagem",
        )


class FrontendEventSerializer(serializers.ModelSerializer):
    title = serializers.CharField(source="titulo")
    date = serializers.SerializerMethodField()
    time = serializers.SerializerMethodField()
    type = serializers.CharField(source="tipo")
    description = serializers.CharField(source="descricao")
    location = serializers.CharField(source="local")
    instructor = serializers.CharField(source="instrutor")
    vacancies = serializers.CharField(source="vagas")
    image = serializers.SerializerMethodField()

    class Meta:
        model = Evento
        fields = (
            "id",
            "title",
            "date",
            "time",
            "type",
            "description",
            "location",
            "instructor",
            "vacancies",
            "image",
        )

    def get_date(self, obj: Evento) -> str:
        return obj.data_hora.strftime("%Y-%m-%d")

    def get_time(self, obj: Evento) -> str:
        return obj.data_hora.strftime("%H:%M")

    def get_image(self, obj: Evento) -> str:
        request = self.context.get("request")
        return _build_media_url(obj.imagem, "", request=request)


class AvisoFrontendSerializer(serializers.ModelSerializer):
    title = serializers.CharField(source="titulo")
    category = serializers.CharField(source="categoria")
    date = serializers.SerializerMethodField()
    summary = serializers.CharField(source="resumo")
    content = serializers.CharField(source="conteudo")
    author = serializers.CharField(source="autor")

    class Meta:
        model = Aviso
        fields = ("id", "title", "category", "date", "summary", "content", "author")

    def get_date(self, obj: Aviso) -> str:
        return obj.data_exibicao or obj.criado_em.strftime("%d/%m/%Y")


class ChamadoFrontendSerializer(serializers.ModelSerializer):
    title = serializers.CharField(source="titulo")
    author = serializers.CharField(source="autor_nome")
    authorRole = serializers.CharField(source="autor_cargo")
    screen = serializers.CharField(source="tela_origem")
    displayStatus = serializers.CharField(source="status_exibicao")
    approvalStatus = serializers.SerializerMethodField()
    approvalReason = serializers.CharField(source="motivo_aprovacao")
    messages = serializers.JSONField(source="mensagens")
    date = serializers.SerializerMethodField()

    class Meta:
        model = Chamado
        fields = (
            "id",
            "category",
            "title",
            "author",
            "authorRole",
            "screen",
            "status",
            "displayStatus",
            "approvalStatus",
            "approvalReason",
            "messages",
            "date",
        )
        extra_kwargs = {
            "category": {"source": "categoria"},
        }

    def get_approvalStatus(self, obj: Chamado) -> str | None:
        return obj.status_aprovacao or None

    def get_date(self, obj: Chamado) -> str:
        return obj.criado_em.strftime("%d/%m/%Y às %H:%M")


class LogAuditoriaFrontendSerializer(serializers.ModelSerializer):
    id = serializers.SerializerMethodField()
    action = serializers.CharField(source="acao")
    details = serializers.CharField(source="detalhes")
    user = serializers.CharField(source="usuario_nome")
    date = serializers.SerializerMethodField()

    class Meta:
        model = LogAuditoria
        fields = ("id", "action", "details", "date", "user")

    def get_id(self, obj: LogAuditoria) -> str:
        return str(obj.pk)

    def get_date(self, obj: LogAuditoria) -> str:
        return obj.criado_em.strftime("%d/%m/%Y, %H:%M:%S")
