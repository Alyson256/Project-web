from django.db import models
from django.core.exceptions import ValidationError
from django.contrib.auth.models import User


def validar_tamanho_imagem(arquivo):
    if arquivo.size > 5 * 1024 * 1024:
        raise ValidationError("A imagem nao pode ter mais de 5 MB.")


class PerfilMembro(models.Model):
    class Cargo(models.TextChoices):
        ADMIN = "ADMIN", "Administrador"
        GESTOR = "GESTOR", "Gestor"
        PRODUTOR = "PRODUTOR", "Produtor"
        APRENDIZ = "APRENDIZ", "Aprendiz"

    Role = Cargo

    user = models.OneToOneField(
        User,
        on_delete=models.CASCADE,
        related_name="perfil_membro",
    )
    role = models.CharField(
        max_length=20,
        choices=Cargo.choices,
        default=Cargo.APRENDIZ,
    )
    telefone_whatsapp = models.CharField(max_length=20, blank=True)
    bio = models.TextField(blank=True)
    ativo = models.BooleanField(default=True)

    def __str__(self):
        return f"{self.user.get_full_name() or self.user.username} ({self.get_role_display()})"


class Produto(models.Model):
    produtor = models.ForeignKey(
        PerfilMembro,
        on_delete=models.CASCADE,
        related_name="produtos",
    )
    nome = models.CharField(max_length=200)
    descricao = models.TextField(blank=True)
    categoria = models.CharField(max_length=100)
    preco = models.DecimalField(max_digits=10, decimal_places=2)
    disponivel = models.BooleanField(default=True)
    imagem = models.ImageField(
        upload_to="produtos/",
        blank=True,
        validators=[validar_tamanho_imagem],
    )

    def __str__(self):
        return self.nome


class Evento(models.Model):
    titulo = models.CharField(max_length=200)
    descricao = models.TextField(blank=True)
    data_hora = models.DateTimeField()
    local = models.CharField(max_length=255)
    ativo = models.BooleanField(default=True)
    imagem = models.ImageField(
        upload_to="eventos/",
        blank=True,
        validators=[validar_tamanho_imagem],
    )

    def __str__(self):
        return self.titulo
