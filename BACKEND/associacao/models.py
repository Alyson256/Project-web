from django.contrib.auth.models import User
from django.core.exceptions import ValidationError
from django.db import models
from django.utils import timezone


def validar_tamanho_imagem(arquivo):
    if arquivo.size > 5 * 1024 * 1024:
        raise ValidationError("A imagem nao pode ter mais de 5 MB.")


FRONTEND_TO_BACKEND_ROLE = {
    "adm": "ADMIN",
    "admin": "ADMIN",
    "gestor": "GESTOR",
    "produtor": "PRODUTOR",
    "colaborador": "PRODUTOR",
    "aprendiz": "APRENDIZ",
    "aprendiz_gestor": "APRENDIZ_GESTOR",
    "visitante": "VISITANTE",
}

BACKEND_TO_FRONTEND_ROLE = {
    "ADMIN": "adm",
    "GESTOR": "gestor",
    "PRODUTOR": "produtor",
    "APRENDIZ": "aprendiz",
    "APRENDIZ_GESTOR": "aprendiz_gestor",
    "VISITANTE": "visitante",
}


class PerfilMembro(models.Model):
    class Cargo(models.TextChoices):
        ADMIN = "ADMIN", "Administrador"
        GESTOR = "GESTOR", "Gestor"
        PRODUTOR = "PRODUTOR", "Produtor"
        APRENDIZ = "APRENDIZ", "Aprendiz"
        APRENDIZ_GESTOR = "APRENDIZ_GESTOR", "Aprendiz de Gestão"
        VISITANTE = "VISITANTE", "Visitante"

    Role = Cargo

    user = models.OneToOneField(
        User,
        on_delete=models.CASCADE,
        related_name="perfil_membro",
    )
    role = models.CharField(
        max_length=20,
        choices=Cargo.choices,
        default=Cargo.VISITANTE,
    )
    uid_externo = models.CharField(max_length=128, blank=True, db_index=True)
    foto_url = models.URLField(max_length=500, blank=True)
    email_verificado = models.BooleanField(default=False)
    telefone_whatsapp = models.CharField(max_length=20, blank=True)
    whatsapp_autorizado = models.BooleanField(default=False)
    receber_contatos_agora = models.BooleanField(default=True)
    bio = models.TextField(blank=True)
    ativo = models.BooleanField(default=True)

    # Metadados de progresso cooperativo e treinamento (sincronizados com o painel de gestão)
    status_cooperativa = models.CharField(max_length=20, blank=True, default="ativo")
    etapa_texto = models.CharField(max_length=120, blank=True)
    alvo_treinamento = models.CharField(max_length=20, blank=True)
    etapas_concluidas = models.PositiveSmallIntegerField(default=0)
    total_etapas = models.PositiveSmallIntegerField(default=3)
    concluido_em = models.CharField(max_length=50, blank=True)
    ultima_atividade = models.CharField(max_length=80, blank=True)
    itens_praticados = models.JSONField(default=list, blank=True)

    @property
    def frontend_role(self) -> str:
        return BACKEND_TO_FRONTEND_ROLE.get(self.role, "visitante")

    @classmethod
    def normalize_to_backend_role(cls, raw_role: str | None) -> str:
        if not raw_role:
            return cls.Cargo.VISITANTE
        cleaned = str(raw_role).strip()
        upper = cleaned.upper()
        if upper in dict(cls.Cargo.choices):
            return upper
        return FRONTEND_TO_BACKEND_ROLE.get(cleaned.lower(), cls.Cargo.VISITANTE)

    def __str__(self):
        return f"{self.user.get_full_name() or self.user.username} ({self.get_role_display()})"


class Produto(models.Model):
    class Status(models.TextChoices):
        PUBLICADO = "publicado", "Publicado"
        EM_REVISAO = "em_revisao", "Em Revisão"
        RASCUNHO = "rascunho", "Rascunho"
        AJUSTE_SOLICITADO = "ajuste_solicitado", "Ajuste Solicitado"

    produtor = models.ForeignKey(
        PerfilMembro,
        on_delete=models.CASCADE,
        related_name="produtos",
    )
    nome = models.CharField(max_length=200)
    tecnica = models.CharField(max_length=150, blank=True)
    descricao = models.TextField(blank=True)
    categoria = models.CharField(max_length=100, default="Artesanato")
    preco = models.DecimalField(max_digits=10, decimal_places=2)
    estoque = models.PositiveIntegerField(default=1)
    disponivel = models.BooleanField(default=True)
    status = models.CharField(
        max_length=25,
        choices=Status.choices,
        default=Status.PUBLICADO,
        db_index=True,
    )
    feedback_ajuste = models.TextField(blank=True)
    contatos_recebidos = models.PositiveIntegerField(default=0)
    imagem = models.ImageField(
        upload_to="produtos/",
        blank=True,
        validators=[validar_tamanho_imagem],
    )
    imagem_url_externa = models.URLField(max_length=600, blank=True)
    criado_em = models.DateTimeField(default=timezone.now, editable=False)
    atualizado_em = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-id"]

    def __str__(self):
        return self.nome


class Evento(models.Model):
    titulo = models.CharField(max_length=200)
    tipo = models.CharField(max_length=50, default="Oficina", blank=True)
    descricao = models.TextField(blank=True)
    data_hora = models.DateTimeField()
    local = models.CharField(
        max_length=255,
        default="Espaço Comunitário · Associação Julieta Barros",
    )
    instrutor = models.CharField(max_length=150, blank=True)
    vagas = models.CharField(max_length=100, blank=True)
    ativo = models.BooleanField(default=True)
    imagem = models.ImageField(
        upload_to="eventos/",
        blank=True,
        validators=[validar_tamanho_imagem],
    )
    criado_em = models.DateTimeField(default=timezone.now, editable=False)

    class Meta:
        ordering = ["data_hora", "-id"]

    def __str__(self):
        return self.titulo


class Aviso(models.Model):
    titulo = models.CharField(max_length=200)
    categoria = models.CharField(max_length=30, default="Aviso")
    resumo = models.TextField(blank=True)
    conteudo = models.TextField()
    autor = models.CharField(max_length=150, default="Gestão do Ateliê")
    data_exibicao = models.CharField(max_length=40, blank=True)
    ativo = models.BooleanField(default=True)
    criado_em = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-id"]

    def __str__(self):
        return self.titulo


class Chamado(models.Model):
    autor = models.ForeignKey(
        PerfilMembro,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="chamados",
    )
    autor_nome = models.CharField(max_length=150)
    autor_cargo = models.CharField(max_length=40, blank=True)
    categoria = models.CharField(max_length=20, default="produtor")
    titulo = models.CharField(max_length=200)
    tela_origem = models.CharField(max_length=120, blank=True)
    status = models.CharField(max_length=20, default="aberto")
    status_exibicao = models.CharField(max_length=40, default="Aguardando resposta")
    status_aprovacao = models.CharField(max_length=20, blank=True)
    motivo_aprovacao = models.TextField(blank=True)
    mensagens = models.JSONField(default=list, blank=True)
    criado_em = models.DateTimeField(auto_now_add=True)
    atualizado_em = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-id"]

    def __str__(self):
        return f"#{self.pk} - {self.titulo}"


class SecaoCooperativa(models.Model):
    chave = models.CharField(max_length=60, unique=True)
    dados = models.JSONField(default=dict, blank=True)
    atualizado_em = models.DateTimeField(auto_now=True)

    def __str__(self):
        return self.chave


class LogAuditoria(models.Model):
    acao = models.CharField(max_length=120)
    detalhes = models.TextField()
    usuario_nome = models.CharField(max_length=150)
    ator = models.ForeignKey(
        PerfilMembro,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="logs_auditoria",
    )
    criado_em = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-id"]

    def __str__(self):
        return f"{self.acao} ({self.usuario_nome})"


class DesejoVisitante(models.Model):
    """ Vínculo único entre um visitante/usuário e uma peça desejada da vitrine. """

    visitante = models.ForeignKey(
        PerfilMembro,
        on_delete=models.CASCADE,
        related_name="desejos",
    )
    produto = models.ForeignKey(
        Produto,
        on_delete=models.CASCADE,
        related_name="desejos",
    )
    criado_em = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-criado_em", "-id"]
        constraints = [
            models.UniqueConstraint(
                fields=["visitante", "produto"],
                name="unique_desejo_visitante_produto",
            )
        ]

    def __str__(self):
        return f"{self.visitante} -> {self.produto}"

