from __future__ import annotations

import base64
from io import BytesIO
from datetime import timedelta
import shutil
import tempfile
from unittest.mock import patch

from django.contrib.auth.models import User
from django.db import connection
from django.test import TestCase, override_settings
from django.utils import timezone
from PIL import Image
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import RefreshToken

from .models import Evento, LogAuditoria, PerfilMembro, Produto


def _make_tiny_png_data_url() -> str:
    buf = BytesIO()
    img = Image.new("RGB", (24, 24), color=(21, 128, 61))
    img.save(buf, format="PNG")
    b64 = base64.b64encode(buf.getvalue()).decode("ascii")
    return f"data:image/png;base64,{b64}"


@override_settings(DEBUG=False)
class AssociacaoSecurityAndWorkflowTests(TestCase):
    def setUp(self):
        self._temp_media = tempfile.mkdtemp(prefix="potengi_test_media_")
        self._media_override = override_settings(MEDIA_ROOT=self._temp_media)
        self._media_override.enable()

        self.client = APIClient()

        self.admin_user = User.objects.create_user(
            username="admin_tec", email="admin@associacao.org", first_name="Admin", last_name="Técnico"
        )
        self.admin_perfil = PerfilMembro.objects.create(
            user=self.admin_user, role=PerfilMembro.Cargo.ADMIN, uid_externo="uid_admin"
        )

        self.gestor_user = User.objects.create_user(
            username="ana_gestora", email="ana@associacao.org", first_name="Ana", last_name="Gestora"
        )
        self.gestor_perfil = PerfilMembro.objects.create(
            user=self.gestor_user, role=PerfilMembro.Cargo.GESTOR, uid_externo="uid_gestor"
        )

        self.produtor_user = User.objects.create_user(
            username="maria_artesa", email="maria@associacao.org", first_name="Maria", last_name="Artesã"
        )
        self.produtor_perfil = PerfilMembro.objects.create(
            user=self.produtor_user,
            role=PerfilMembro.Cargo.PRODUTOR,
            uid_externo="uid_maria",
            telefone_whatsapp="84999991234",
            whatsapp_autorizado=False,
            receber_contatos_agora=True,
        )

        self.aprendiz_user = User.objects.create_user(
            username="laura_aprendiz", email="laura@associacao.org", first_name="Dona", last_name="Laura"
        )
        self.aprendiz_perfil = PerfilMembro.objects.create(
            user=self.aprendiz_user,
            role=PerfilMembro.Cargo.APRENDIZ,
            uid_externo="uid_laura",
            status_cooperativa="treinamento",
        )

        self.visitante_user = User.objects.create_user(
            username="joao_vis", email="joao@gmail.com", first_name="João", last_name="Visitante"
        )
        self.visitante_perfil = PerfilMembro.objects.create(
            user=self.visitante_user, role=PerfilMembro.Cargo.VISITANTE, uid_externo="uid_joao"
        )

    def tearDown(self):
        self._media_override.disable()
        shutil.rmtree(self._temp_media, ignore_errors=True)

    def _auth_client(self, user: User) -> APIClient:
        c = APIClient()
        token = str(RefreshToken.for_user(user).access_token)
        c.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")
        return c

    def test_health_endpoint_responds_ok(self):
        res = self.client.get("/api/health/")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["status"], "ok")
        self.assertEqual(res.data["backend"], "django")

    def test_role_mapping_case_insensitive_consistency(self):
        self.assertEqual(self.admin_perfil.frontend_role, "adm")
        self.assertEqual(self.gestor_perfil.frontend_role, "gestor")
        self.assertEqual(self.produtor_perfil.frontend_role, "produtor")
        self.assertEqual(self.aprendiz_perfil.frontend_role, "aprendiz")
        self.assertEqual(self.visitante_perfil.frontend_role, "visitante")
        self.assertEqual(PerfilMembro.normalize_to_backend_role("adm"), PerfilMembro.Cargo.ADMIN)
        self.assertEqual(PerfilMembro.normalize_to_backend_role("colaborador"), PerfilMembro.Cargo.PRODUTOR)
        self.assertEqual(
            PerfilMembro.normalize_to_backend_role("aprendiz_gestor"),
            PerfilMembro.Cargo.APRENDIZ_GESTOR,
        )

    def test_dev_tokens_strictly_blocked_when_debug_is_false(self):
        c = APIClient()
        c.credentials(HTTP_AUTHORIZATION="Bearer dev_adm")
        res = c.get("/api/cooperative/members/")
        self.assertEqual(res.status_code, 403)

    @patch("associacao.views.verify_external_google_token")
    def test_google_sync_creates_visitor_by_default_and_preserves_existing_roles(self, mock_verify):
        mock_verify.return_value = {
            "sub": "google_new_123",
            "email": "nova.visitante@gmail.com",
            "email_verified": True,
            "given_name": "Clara",
            "family_name": "Potiguar",
            "picture": "https://lh3.googleusercontent.com/a/photo",
        }
        res = self.client.post(
            "/api/auth/google-sync",
            {"id_token": "fake.valid.token"},
            format="json",
        )
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["role"], "visitante")
        self.assertTrue(res.data.get("access"))

        # Gestora existente fazendo login mantém cargo 'gestor'
        mock_verify.return_value = {
            "sub": "uid_gestor",
            "email": "ana@associacao.org",
            "email_verified": True,
            "given_name": "Ana",
            "family_name": "Gestora",
        }
        res_gestor = self.client.post(
            "/api/auth/google-sync/",
            {"id_token": "fake.valid.gestor.token"},
            format="json",
        )
        self.assertEqual(res_gestor.status_code, 200)
        self.assertEqual(res_gestor.data["role"], "gestor")

    def test_editorial_product_lifecycle_media_conversion_and_lgpd_whatsapp(self):
        visitor_client = self._auth_client(self.visitante_user)
        producer_client = self._auth_client(self.produtor_user)
        manager_client = self._auth_client(self.gestor_user)

        # 1. Visitante não pode criar peça
        forbidden = visitor_client.post(
            "/api/products/",
            {"title": "Tentativa", "technique": "Cerâmica", "price": 50, "stock": 1},
            format="json",
        )
        self.assertEqual(forbidden.status_code, 403)

        # 2. Produtora cadastra peça com imagem Base64 -> entra como 'em_revisao' e converte foto em arquivo real
        created = producer_client.post(
            "/api/products",
            {
                "title": "Vaso de Barro Vermelho",
                "technique": "Cerâmica Tradicional",
                "description": "Modelado à mão.",
                "price": 85.5,
                "stock": 2,
                "image": _make_tiny_png_data_url(),
            },
            format="json",
        )
        self.assertEqual(created.status_code, 201)
        product_data = created.data["product"]
        product_id = product_data["id"]
        self.assertEqual(product_data["status"], "em_revisao")
        self.assertEqual(product_data["artist"], "Maria Artesã")
        self.assertIn("/media/produtos/", product_data["image"])
        self.assertFalse(product_data["image"].startswith("data:image/"))

        # 3. Vitrine pública NÃO exibe peça em revisão
        public_list = self.client.get("/api/products/")
        self.assertEqual(len(public_list.data), 0)
        legacy_list = self.client.get("/api/produtos/")
        self.assertEqual(len(legacy_list.data), 0)

        # 4. Produtora fica impedida de editar enquanto peça está em revisão
        locked_edit = producer_client.patch(
            f"/api/products/{product_id}/",
            {"title": "Alteração Bloqueada"},
            format="json",
        )
        self.assertEqual(locked_edit.status_code, 400)

        # 5. Gestora solicita ajuste -> produtora edita -> volta para 'em_revisao'
        adj = manager_client.post(
            f"/api/products/{product_id}/request-adjustment",
            {"reason": "Ajustar descrição das dimensões."},
            format="json",
        )
        self.assertEqual(adj.status_code, 200)
        self.assertEqual(adj.data["product"]["status"], "ajuste_solicitado")
        self.assertEqual(adj.data["product"]["adjustmentFeedback"], "Ajustar descrição das dimensões.")

        edited = producer_client.patch(
            f"/api/products/{product_id}/",
            {"description": "Modelado à mão — 25cm de altura."},
            format="json",
        )
        self.assertEqual(edited.status_code, 200)
        self.assertEqual(edited.data["product"]["status"], "em_revisao")

        # 6. Gestora aprova peça -> publicada na vitrine pública (com LGPD ocultando WhatsApp não autorizado)
        approved = manager_client.post(f"/api/products/{product_id}/approve/", {}, format="json")
        self.assertEqual(approved.status_code, 200)
        self.assertEqual(approved.data["product"]["status"], "publicado")

        public_after = self.client.get("/api/products/")
        self.assertEqual(len(public_after.data), 1)
        self.assertIsNone(public_after.data[0]["sellerWhatsapp"])
        self.assertFalse(public_after.data[0]["sellerAvailable"])

        # 7. Produtora autoriza WhatsApp -> vitrine passa a expor contato e contabilizar cliques
        contact_res = producer_client.patch(
            "/api/cooperative/members/me/contact/",
            {"whatsapp": "(84) 99999-1234", "authorized": True, "receiveContactsNow": True},
            format="json",
        )
        self.assertEqual(contact_res.status_code, 200)

        public_with_wa = self.client.get("/api/products/")
        self.assertEqual(public_with_wa.data[0]["sellerWhatsapp"], "84999991234")
        self.assertTrue(public_with_wa.data[0]["sellerAvailable"])

        legacy_after = self.client.get("/api/produtos/")
        self.assertEqual(len(legacy_after.data), 1)
        self.assertEqual(legacy_after.data[0]["produtor_nome"], "Maria Artesã")

        click_res = self.client.post(f"/api/products/{product_id}/register-contact/", {}, format="json")
        self.assertEqual(click_res.status_code, 200)
        self.assertEqual(Produto.objects.get(pk=product_id).contatos_recebidos, 1)

    def test_rbac_prevents_manager_from_granting_or_modifying_admin(self):
        manager_client = self._auth_client(self.gestor_user)

        # Gestora pode promover aprendiz para produtor
        ok_promo = manager_client.patch(
            f"/api/cooperative/members/{self.aprendiz_perfil.pk}/role/",
            {"role": "produtor", "status": "ativo", "actionLabel": "Promoção de Cargo"},
            format="json",
        )
        self.assertEqual(ok_promo.status_code, 200)
        self.aprendiz_perfil.refresh_from_db()
        self.assertEqual(self.aprendiz_perfil.role, PerfilMembro.Cargo.PRODUTOR)

        # Gestora NÃO pode promover ninguém a ADMIN ('adm')
        escalate_attempt = manager_client.patch(
            f"/api/cooperative/members/{self.aprendiz_perfil.pk}/role/",
            {"role": "adm"},
            format="json",
        )
        self.assertEqual(escalate_attempt.status_code, 403)

        # Gestora NÃO pode rebaixar um ADMIN existente
        demote_admin_attempt = manager_client.patch(
            f"/api/cooperative/members/{self.admin_perfil.pk}/role/",
            {"role": "visitante"},
            format="json",
        )
        self.assertEqual(demote_admin_attempt.status_code, 403)

        # Auditoria registrou as ações válidas
        self.assertTrue(LogAuditoria.objects.filter(acao="Promoção de Cargo").exists())

    def test_site_content_store_converts_base64_gallery_to_media_files(self):
        manager_client = self._auth_client(self.gestor_user)
        put_res = manager_client.put(
            "/api/cooperative/store/siteContent/",
            {
                "data": {
                    "storyTitle": "Nossa História",
                    "storyText": "Tradição potiguar.",
                    "teamPhoto": _make_tiny_png_data_url(),
                    "galleryPhotos": [
                        {"id": 1, "title": "Oficina de Barro", "url": _make_tiny_png_data_url()}
                    ],
                    "videoUrl": "",
                }
            },
            format="json",
        )
        self.assertEqual(put_res.status_code, 200)
        saved_content = put_res.data["data"]
        self.assertIn("/media/galeria/", saved_content["teamPhoto"])
        self.assertIn("/media/galeria/", saved_content["galleryPhotos"][0]["url"])

        public_store = self.client.get("/api/cooperative/store/")
        self.assertEqual(public_store.status_code, 200)
        self.assertEqual(public_store.data["store"]["siteContent"]["storyTitle"], "Nossa História")

    def test_visitor_wishlist_and_producer_per_visitor_summary(self):
        # Cria duas peças publicadas da Maria Artesã e uma peça de outra produtora
        outro_user = User.objects.create_user(
            username="seu_joao", email="joao.art@associacao.org", first_name="João", last_name="Batista"
        )
        outro_produtor = PerfilMembro.objects.create(
            user=outro_user, role=PerfilMembro.Cargo.PRODUTOR, uid_externo="uid_joao_art"
        )
        peca_1 = Produto.objects.create(
            produtor=self.produtor_perfil,
            nome="Vaso de Barro",
            tecnica="Cerâmica",
            categoria="Cerâmica",
            preco="70.00",
            estoque=2,
            disponivel=True,
            status=Produto.Status.PUBLICADO,
        )
        peca_2 = Produto.objects.create(
            produtor=self.produtor_perfil,
            nome="Travessa Esmaltada",
            tecnica="Cerâmica",
            categoria="Cerâmica",
            preco="95.00",
            estoque=1,
            disponivel=True,
            status=Produto.Status.PUBLICADO,
        )
        peca_outro = Produto.objects.create(
            produtor=outro_produtor,
            nome="Cesto de Taboa",
            tecnica="Trançado",
            categoria="Trançado",
            preco="60.00",
            estoque=3,
            disponivel=True,
            status=Produto.Status.PUBLICADO,
        )

        # Segundo visitante
        vis2_user = User.objects.create_user(
            username="clara_vis", email="clara@gmail.com", first_name="Clara", last_name="Ribeiro"
        )
        PerfilMembro.objects.create(
            user=vis2_user, role=PerfilMembro.Cargo.VISITANTE, uid_externo="uid_clara"
        )

        vis1_client = self._auth_client(self.visitante_user)
        vis2_client = self._auth_client(vis2_user)
        producer_client = self._auth_client(self.produtor_user)

        # Visitante 1 (João Visitante) adiciona 2 peças de Maria Artesã + 1 peça de outro produtor
        r1 = vis1_client.post(f"/api/products/{peca_1.pk}/wishlist/", {"action": "add"}, format="json")
        self.assertEqual(r1.status_code, 200)
        self.assertTrue(r1.data["wishlisted"])
        self.assertEqual(r1.data["wishlistCount"], 1)

        # Repetir 'add' na mesma peça é idempotente (não infla contagem)
        r1_dup = vis1_client.post(f"/api/products/{peca_1.pk}/wishlist/", {"action": "add"}, format="json")
        self.assertEqual(r1_dup.data["wishlistCount"], 1)

        vis1_client.post(f"/api/products/{peca_2.pk}/wishlist/", {"action": "add"}, format="json")
        vis1_client.post(f"/api/products/{peca_outro.pk}/wishlist/", {"action": "add"}, format="json")

        # Visitante 2 (Clara Ribeiro) adiciona 1 peça de Maria Artesã
        vis2_client.post(f"/api/products/{peca_1.pk}/wishlist/", {"action": "add"}, format="json")

        # GET /api/wishlist/ retorna os 3 itens do Visitante 1
        my_wl = vis1_client.get("/api/wishlist/")
        self.assertEqual(my_wl.status_code, 200)
        self.assertEqual(my_wl.data["count"], 3)

        # GET /api/products/ traz wishlistCount=2 para peca_1 e isWishlisted=True para Visitante 1
        catalog_vis1 = vis1_client.get("/api/products/")
        peca1_serialized = next(p for p in catalog_vis1.data if p["id"] == peca_1.pk)
        self.assertEqual(peca1_serialized["wishlistCount"], 2)
        self.assertTrue(peca1_serialized["isWishlisted"])

        # Visitante não pode consultar o painel exclusivo do produtor (403)
        self.assertEqual(vis1_client.get("/api/producer/wishlist-summary/").status_code, 403)

        # Produtora Maria Artesã consulta resumo: vê APENAS desejos nas suas peças (3 no total: João V.=2, Clara R.=1),
        # sem expor e-mail ou peças de outros produtores
        summary = producer_client.get("/api/producer/wishlist-summary/")
        self.assertEqual(summary.status_code, 200)
        self.assertEqual(summary.data["totalWishes"], 3)
        self.assertEqual(summary.data["visitorsCount"], 2)
        by_visitor = summary.data["byVisitor"]
        self.assertEqual(by_visitor[0]["visitorLabel"], "João V.")
        self.assertEqual(by_visitor[0]["wishesCount"], 2)
        self.assertNotIn("Cesto de Taboa", by_visitor[0]["pieceTitles"])
        self.assertEqual(by_visitor[1]["visitorLabel"], "Clara R.")
        self.assertEqual(by_visitor[1]["wishesCount"], 1)

        # Remoção pelo Visitante 2 atualiza contagem imediatamente
        rem = vis2_client.delete(f"/api/products/{peca_1.pk}/wishlist/")
        self.assertEqual(rem.status_code, 200)
        self.assertFalse(rem.data["wishlisted"])
        self.assertEqual(rem.data["wishlistCount"], 1)

    def test_o2o_sql_views_and_analytics_endpoint(self):
        outro_user = User.objects.create_user(
            username="joao_ceramica", email="joao.c@associacao.org", first_name="João", last_name="Batista"
        )
        outro_produtor = PerfilMembro.objects.create(
            user=outro_user, role=PerfilMembro.Cargo.PRODUTOR, uid_externo="uid_joao_c"
        )
        peca_maria = Produto.objects.create(
            produtor=self.produtor_perfil,
            nome="Vaso Barro",
            tecnica="Cerâmica",
            categoria="Cerâmica",
            preco="80.00",
            estoque=2,
            disponivel=True,
            contatos_recebidos=4,
            status=Produto.Status.PUBLICADO,
        )
        peca_joao = Produto.objects.create(
            produtor=outro_produtor,
            nome="Cesto Fibra",
            tecnica="Trançado",
            categoria="Trançado",
            preco="65.00",
            estoque=1,
            disponivel=True,
            contatos_recebidos=2,
            status=Produto.Status.PUBLICADO,
        )

        vis_client = self._auth_client(self.visitante_user)
        vis_client.post(f"/api/products/{peca_maria.pk}/wishlist/", {"action": "add"}, format="json")
        vis_client.post(f"/api/products/{peca_joao.pk}/wishlist/", {"action": "add"}, format="json")

        # 1. Verifica que as VIEWs SQL (vw_indicadores_o2o_tecnica e vw_indicadores_o2o_peca) existem e calculam exato
        with connection.cursor() as cursor:
            cursor.execute(
                "SELECT tecnica, total_pecas, total_desejos, total_contatos_whatsapp "
                "FROM vw_indicadores_o2o_tecnica ORDER BY tecnica"
            )
            rows = cursor.fetchall()
            self.assertEqual(len(rows), 2)
            self.assertEqual(rows[0], ("Cerâmica", 1, 1, 4))
            self.assertEqual(rows[1], ("Trançado", 1, 1, 2))

            cursor.execute(
                "SELECT produto_id, total_desejos, total_contatos_whatsapp, engajamento_total "
                "FROM vw_indicadores_o2o_peca WHERE produto_id = %s",
                [peca_maria.pk],
            )
            peca_row = cursor.fetchone()
            self.assertEqual(peca_row, (peca_maria.pk, 1, 4, 5))

        # 2. Visitante não acessa o endpoint analítico
        self.assertEqual(vis_client.get("/api/analytics/o2o/").status_code, 403)

        # 3. Produtora vê apenas suas próprias peças por padrão
        producer_client = self._auth_client(self.produtor_user)
        res_prod = producer_client.get("/api/analytics/o2o/")
        self.assertEqual(res_prod.status_code, 200)
        self.assertEqual(res_prod.data["summary"]["totalPublishedPieces"], 1)
        self.assertEqual(res_prod.data["summary"]["totalWishes"], 1)
        self.assertEqual(res_prod.data["summary"]["totalWhatsappContacts"], 4)
        self.assertEqual(len(res_prod.data["topPieces"]), 1)
        self.assertEqual(res_prod.data["topPieces"][0]["title"], "Vaso Barro")

        # 4. Gestora vê todos os indicadores agregados da associação
        manager_client = self._auth_client(self.gestor_user)
        res_mgr = manager_client.get("/api/analytics/o2o/")
        self.assertEqual(res_mgr.status_code, 200)
        self.assertEqual(res_mgr.data["summary"]["totalPublishedPieces"], 2)
        self.assertEqual(res_mgr.data["summary"]["totalWishes"], 2)
        self.assertEqual(res_mgr.data["summary"]["totalWhatsappContacts"], 6)
        self.assertEqual(res_mgr.data["summary"]["whatsappPerWishRatio"], 3.0)
        self.assertEqual(len(res_mgr.data["byTechnique"]), 2)

    def test_event_manual_delete_and_automatic_expiration_purge(self):
        manager_client = self._auth_client(self.gestor_user)
        visitor_client = self._auth_client(self.visitante_user)
        producer_client = self._auth_client(self.produtor_user)

        now = timezone.now()
        # Evento expirado (passou há 1 minuto) e evento futuro (daqui a 2 horas)
        expired_ev = Evento.objects.create(
            titulo="Oficina Encerrada",
            tipo="Oficina",
            data_hora=now - timedelta(minutes=1),
            ativo=True,
        )
        future_ev = Evento.objects.create(
            titulo="Feira Futura",
            tipo="Feira",
            data_hora=now + timedelta(hours=2),
            ativo=True,
        )

        # GET /api/events/ purga automaticamente o evento expirado e mantém apenas o futuro
        res_list = self.client.get("/api/events/")
        self.assertEqual(res_list.status_code, 200)
        self.assertEqual(len(res_list.data), 1)
        self.assertEqual(res_list.data[0]["id"], future_ev.pk)
        self.assertFalse(Evento.objects.filter(pk=expired_ev.pk).exists())

        # Visitante e produtor não podem excluir eventos manualmente (403)
        self.assertEqual(visitor_client.delete(f"/api/events/{future_ev.pk}/").status_code, 403)
        self.assertEqual(producer_client.delete(f"/api/events/{future_ev.pk}/").status_code, 403)

        # Gestor exclui manualmente o evento futuro (204) e registra auditoria
        del_res = manager_client.delete(f"/api/events/{future_ev.pk}/")
        self.assertEqual(del_res.status_code, 204)
        self.assertFalse(Evento.objects.filter(pk=future_ev.pk).exists())
        self.assertTrue(LogAuditoria.objects.filter(acao="Exclusão de Evento").exists())

