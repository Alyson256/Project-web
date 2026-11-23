from rest_framework.viewsets import ReadOnlyModelViewSet

from .models import Evento, Produto
from .serializers import EventoSerializer, ProdutoSerializer


class ProdutoViewSet(ReadOnlyModelViewSet):
    queryset = Produto.objects.all()
    serializer_class = ProdutoSerializer


class EventoViewSet(ReadOnlyModelViewSet):
    queryset = Evento.objects.all()
    serializer_class = EventoSerializer
