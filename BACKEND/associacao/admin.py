from django.contrib import admin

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


@admin.register(PerfilMembro)
class PerfilMembroAdmin(admin.ModelAdmin):
    list_display = ("user", "role", "telefone_whatsapp", "whatsapp_autorizado", "receber_contatos_agora", "ativo")
    list_filter = ("role", "ativo", "whatsapp_autorizado")
    search_fields = ("user__username", "user__email", "user__first_name", "telefone_whatsapp")


@admin.register(Produto)
class ProdutoAdmin(admin.ModelAdmin):
    list_display = ("nome", "produtor", "tecnica", "categoria", "preco", "estoque", "status", "disponivel")
    list_filter = ("status", "categoria", "disponivel")
    search_fields = ("nome", "tecnica", "descricao", "produtor__user__username", "produtor__user__first_name")


@admin.register(Evento)
class EventoAdmin(admin.ModelAdmin):
    list_display = ("titulo", "tipo", "data_hora", "local", "ativo")
    list_filter = ("ativo", "tipo")
    search_fields = ("titulo", "descricao", "local")


@admin.register(Aviso)
class AvisoAdmin(admin.ModelAdmin):
    list_display = ("titulo", "categoria", "autor", "ativo", "criado_em")
    list_filter = ("categoria", "ativo")
    search_fields = ("titulo", "resumo", "conteudo")


@admin.register(Chamado)
class ChamadoAdmin(admin.ModelAdmin):
    list_display = ("id", "titulo", "categoria", "autor_nome", "status", "status_exibicao", "criado_em")
    list_filter = ("categoria", "status")
    search_fields = ("titulo", "autor_nome")


@admin.register(SecaoCooperativa)
class SecaoCooperativaAdmin(admin.ModelAdmin):
    list_display = ("chave", "atualizado_em")
    search_fields = ("chave",)


@admin.register(LogAuditoria)
class LogAuditoriaAdmin(admin.ModelAdmin):
    list_display = ("acao", "usuario_nome", "criado_em")
    list_filter = ("acao",)
    search_fields = ("acao", "detalhes", "usuario_nome")
    readonly_fields = ("acao", "detalhes", "usuario_nome", "ator", "criado_em")


@admin.register(DesejoVisitante)
class DesejoVisitanteAdmin(admin.ModelAdmin):
    list_display = ("visitante", "produto", "criado_em")
    list_filter = ("criado_em",)
    search_fields = ("visitante__user__first_name", "visitante__user__username", "produto__nome")

