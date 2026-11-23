from django.contrib import admin

from .models import Evento, PerfilMembro, Produto


@admin.register(PerfilMembro)
class PerfilMembroAdmin(admin.ModelAdmin):
    list_display = ("user", "role", "telefone_whatsapp", "ativo")
    list_filter = ("role", "ativo")
    search_fields = ("user__username", "user__email", "telefone_whatsapp")


@admin.register(Produto)
class ProdutoAdmin(admin.ModelAdmin):
    list_display = ("nome", "produtor", "categoria", "preco", "disponivel")
    list_filter = ("categoria", "disponivel")
    search_fields = ("nome", "descricao", "produtor__user__username")


@admin.register(Evento)
class EventoAdmin(admin.ModelAdmin):
    list_display = ("titulo", "data_hora", "local", "ativo")
    list_filter = ("ativo",)
    search_fields = ("titulo", "descricao", "local")
