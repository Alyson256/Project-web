from rest_framework.routers import DefaultRouter

from .views import EventoViewSet, ProdutoViewSet


router = DefaultRouter()
router.register("produtos", ProdutoViewSet, basename="produto")
router.register("eventos", EventoViewSet, basename="evento")

urlpatterns = router.urls
