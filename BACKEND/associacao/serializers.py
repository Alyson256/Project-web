from rest_framework import serializers

from .models import Evento, PerfilMembro, Produto


class PerfilMembroSerializer(serializers.ModelSerializer):
    class Meta:
        model = PerfilMembro
        fields = "__all__"


class ProdutoSerializer(serializers.ModelSerializer):
    class Meta:
        model = Produto
        fields = "__all__"


class EventoSerializer(serializers.ModelSerializer):
    class Meta:
        model = Evento
        fields = "__all__"
