from django.urls import include, re_path
from rest_framework.routers import DefaultRouter

from .views import (
    EventoViewSet,
    EventDetailView,
    EventsCollectionView,
    ProductDetailView,
    ProductsCollectionView,
    ProdutoViewSet,
    announcements_view,
    approve_product_view,
    audit_logs_view,
    cooperative_store_get_view,
    cooperative_store_put_section_view,
    google_sync_view,
    health_check_view,
    members_list_view,
    my_contact_settings_view,
    my_wishlist_view,
    o2o_indicators_view,
    producer_wishlist_summary_view,
    register_product_contact_view,
    request_product_adjustment_view,
    ticket_status_view,
    tickets_collection_view,
    toggle_product_wishlist_view,
    update_member_role_view,
)

router = DefaultRouter()
router.register("produtos", ProdutoViewSet, basename="produto")
router.register("eventos", EventoViewSet, basename="evento")

urlpatterns = [
    # Rotas legadas/retrocompatíveis em português (/api/produtos/, /api/eventos/)
    re_path(r"^", include(router.urls)),
    # Healthcheck e Autenticação Google / JWT (aceita com ou sem barra final)
    re_path(r"^health/?$", health_check_view, name="api-health"),
    re_path(r"^auth/google-sync/?$", google_sync_view, name="api-google-sync"),
    re_path(r"^auth/sync/?$", google_sync_view, name="api-auth-sync"),
    # Membros, contato WhatsApp e gestão de cargos (RBAC)
    re_path(r"^cooperative/members/?$", members_list_view, name="api-members-list"),
    re_path(
        r"^cooperative/members/me/contact/?$",
        my_contact_settings_view,
        name="api-member-my-contact",
    ),
    re_path(
        r"^cooperative/members/(?P<identifier>[^/]+)/role/?$",
        update_member_role_view,
        name="api-member-update-role",
    ),
    # Catálogo de peças artesanais (fluxo editorial Rosa Mística)
    re_path(r"^products/?$", ProductsCollectionView.as_view(), name="api-products-list"),
    re_path(r"^products/(?P<pk>\d+)/?$", ProductDetailView.as_view(), name="api-products-detail"),
    re_path(r"^products/(?P<pk>\d+)/approve/?$", approve_product_view, name="api-products-approve"),
    re_path(
        r"^products/(?P<pk>\d+)/request-adjustment/?$",
        request_product_adjustment_view,
        name="api-products-request-adjustment",
    ),
    re_path(
        r"^products/(?P<pk>\d+)/register-contact/?$",
        register_product_contact_view,
        name="api-products-register-contact",
    ),
    re_path(
        r"^products/(?P<pk>\d+)/wishlist/?$",
        toggle_product_wishlist_view,
        name="api-products-wishlist-toggle",
    ),
    re_path(r"^wishlist/?$", my_wishlist_view, name="api-my-wishlist"),
    re_path(
        r"^producer/wishlist-summary/?$",
        producer_wishlist_summary_view,
        name="api-producer-wishlist-summary",
    ),
    re_path(
        r"^analytics/o2o/?$",
        o2o_indicators_view,
        name="api-analytics-o2o",
    ),
    # Agenda, avisos, chamados, auditoria e seções institucionais
    re_path(r"^events/?$", EventsCollectionView.as_view(), name="api-events"),
    re_path(r"^events/(?P<pk>\d+)/?$", EventDetailView.as_view(), name="api-events-detail"),
    re_path(r"^announcements/?$", announcements_view, name="api-announcements"),
    re_path(r"^tickets/?$", tickets_collection_view, name="api-tickets"),
    re_path(r"^tickets/(?P<pk>\d+)/status/?$", ticket_status_view, name="api-ticket-status"),
    re_path(r"^audit-logs/?$", audit_logs_view, name="api-audit-logs"),
    re_path(r"^cooperative/store/?$", cooperative_store_get_view, name="api-cooperative-store"),
    re_path(
        r"^cooperative/store/(?P<section>[A-Za-z]+)/?$",
        cooperative_store_put_section_view,
        name="api-cooperative-store-section",
    ),
]
