# Backend REST API — Associação Julieta Barros

🌐 **Language / Idioma:** [**Português (BR)**](readme.md) | **English (EN)**

> **Academic Context, Dual Licensing & Citation:** See the root [`Docs/README.en.md`](../Docs/README.en.md) (and [`CITATION.cff`](../CITATION.cff) / [`license.md`](../license.md)).
> **Full Specifications:** [Architecture & ERD](../Docs/ARQUITETURA_E_MODELAGEM.md) · [RBAC & LGPD](../Docs/SEGURANCA_LGPD_E_ACESSIBILIDADE.md) · [REST API Reference](../Docs/API_REFERENCE.md) · [Frontend PWA](../FRONTEND/src/documents/READMEENG.MD)

Operational reference for the server layer (**Python + Django + Django REST Framework + PostgreSQL/Supabase**): **6-tier RBAC** engine, **Google OAuth 2.0 + SimpleJWT** authentication, editorial catalog curation, `Pillow` binary media verification, and **O2O** SQL analytical views.

---

## 1. Technology Stack & Pinned Versions (`requirements.txt`)

| Component | Package / Pinned Version | Architectural Purpose |
| :--- | :--- | :--- |
| **Web Framework** | `Django==6.1.3` | Relational ORM, deterministic schema migrations, HTTP security headers, and Django Admin governance. |
| **REST API** | `djangorestframework==3.18.3` | JSON serialization, `APIView`/`ViewSets`, permission enforcement, and Rate Throttling (`120/min` anon, `300/min` auth). |
| **JWT & Google OAuth 2.0** | `djangorestframework_simplejwt==5.5.1`, `google-auth==2.63.1`, `PyJWT==2.15.1` | Server-side cryptographic verification of Google OAuth2 ID Tokens (native `urllib` transport, zero `requests` dependency) and `SimpleJWT` pairs (`access` 8h / `refresh` 7d). |
| **Database** | `psycopg2-binary==2.9.13` | PostgreSQL persistence (`DATABASE_URL` / Supabase Pooler with automatic `sslmode=require` on remote hosts), plus isolated in-memory SQLite mode (`USE_SQLITE_FOR_TESTS=1`). |
| **Media Engine** | `pillow==13.0.0` | Binary image verification (`Image.verify()` for JPG, PNG, WebP up to 5 MB) and automatic Base64 Data-URL-to-file persistence under `MEDIA_ROOT`. |
| **CORS & Environment** | `django-cors-headers==4.9.0`, `python-dotenv==1.2.4` | Strict cross-origin policy enforcement and `.env` secret management. |

---

## 2. Directory Structure

```text
BACKEND/
├── associacao/                  # Core domain application
│   ├── migrations/              # Versioned schema & SQL view migrations (0001 through 0005)
│   │   ├── 0001_initial.py
│   │   ├── 0002_perfilmembro_refactor.py
│   │   ├── 0003_aviso_secaocooperativa_alter_evento_options_and_more.py
│   │   ├── 0004_desejovisitante.py
│   │   └── 0005_indicadores_o2o_views.py
│   ├── admin.py                 # Django Admin configuration for all 8 models
│   ├── authentication.py        # CooperativeJWTAuthentication + Google OAuth2 verifier
│   ├── media_utils.py           # Base64 Data URL decoding & Pillow image verification
│   ├── models.py                # Relational entities, 6-tier RBAC & UniqueConstraints
│   ├── serializers.py           # 1:1 Frontend TypeScript DTOs + backward-compatible PT-BR DTOs
│   ├── tests.py                 # Automated test suite (10 tests: RBAC, OAuth2, LGPD, media, agenda & O2O)
│   ├── urls.py                  # Trailing-slash-tolerant REST URL routing (/?$)
│   └── views.py                 # Domain rules, editorial workflow, wishlist, O2O analytics, agenda & audit
├── core/                        # Global Django configuration
│   ├── settings.py              # Hardening (.env), DATABASE_URL/Pooler SSL, DRF, SimpleJWT, CORS & MEDIA
│   ├── urls.py                  # Root URLconf (/admin/, /api/, /media/)
│   └── asgi.py / wsgi.py        # ASGI/WSGI deployment entrypoints
├── sql/                         # Supplementary PostgreSQL / Supabase provisioning
│   └── supabase_o2o_hardening_and_views.sql
├── .env.example                 # Documented environment variable template
├── manage.py                    # Django CLI entrypoint
└── requirements.txt             # Pinned Python dependencies (UTF-8)
```

---

## 3. Relational Domain Models (`associacao/models.py`)

1. **`PerfilMembro` (`OneToOneField -> auth.User`):** 6 roles (`ADMIN`, `GESTOR`, `PRODUTOR`, `APRENDIZ`, `APRENDIZ_GESTOR`, `VISITANTE`), bidirectionally mapped to Frontend roles; opt-in WhatsApp settings (`telefone_whatsapp`, `whatsapp_autorizado`, `receber_contatos_agora`) and training progress.
2. **`Produto`:** Craft piece linked to its `PerfilMembro` creator (`nome`, `tecnica`, `categoria`, `descricao`, `preco`, `estoque`, `disponivel`, `imagem`, `contatos_recebidos`) and editorial state machine (`rascunho`, `em_revisao`, `ajuste_solicitado`, `publicado`) + `feedback_ajuste`.
3. **`DesejoVisitante`:** Join table (`visitante` ↔ `produto`) enforcing `UniqueConstraint(fields=["visitante", "produto"])` with LGPD visitor anonymization (`"João V."`) in producer summaries.
4. **`Evento`:** Community events featuring automatic server-side purging (`_purge_expired_events`) when `data_hora < timezone.now()` plus manual manager `DELETE`.
5. **`Aviso`:** Announcements (`Mudança`, `Publicação`, `Aviso`).
6. **`Chamado`:** Producer Q&A (`categoria="produtor"`) and technical tickets (`categoria="tecnico"`).
7. **`SecaoCooperativa`:** Dynamic JSON sections (`siteContent`, `trash`, `promotions`, `publicEvents`), converting Base64 gallery photos into disk files under `/media/galeria/`.
8. **`LogAuditoria`:** Immutable administrative audit log (anonymizing `ADMIN` actions as `"Suporte técnico"`).

---

## 4. Operational REST Endpoint Summary (`/api/`)

> Full request/response payloads and status codes in [`../Docs/API_REFERENCE.md`](../Docs/API_REFERENCE.md). All routes accept requests with or without a trailing `/`.

| Route | Methods | Minimum Role | Description |
| :--- | :--- | :--- | :--- |
| `/api/health/` | `GET`, `HEAD` | Public | Django service health and live PostgreSQL connectivity (`200` / `503`). |
| `/api/auth/google-sync/` & `/api/auth/sync/` | `POST` | Public (Google Token/JWT) | Verifies Google ID Token, syncs `PerfilMembro` (defaults to `visitante`), and issues `SimpleJWT`. |
| `/api/cooperative/members/` | `GET` | `GESTOR`, `ADMIN` | Lists active members and training progress. |
| `/api/cooperative/members/me/contact/` | `GET`, `PATCH` | `PRODUTOR`+ | Reads/updates WhatsApp number, LGPD opt-in consent, and live availability. |
| `/api/cooperative/members/<id>/role/` | `PATCH` | `GESTOR`, `ADMIN` | Updates role/progress with audit logging (blocks self-modification and `ADMIN` escalation). |
| `/api/products/` & `/api/products/<pk>/` | `GET`, `POST`, `PATCH`, `DELETE` | `GET` Public* / Write Producer+ | Editorial catalog CRUD with ORM-annotated `wishlistCount` (distinct `Count`). |
| `/api/products/<pk>/approve/` & `/request-adjustment/` | `POST` | `GESTOR`, `ADMIN` | Approves piece (`publicado`) or requests adjustment (`ajuste_solicitado`) with mandatory feedback. |
| `/api/products/<pk>/register-contact/` | `POST` | Public | Atomically increments (`F("contatos_recebidos") + 1`) WhatsApp inquiry counter. |
| `/api/wishlist/` & `/api/products/<pk>/wishlist/` | `GET`, `POST`, `DELETE` | Authenticated | Reads and idempotently toggles published pieces in the user's Wishlist. |
| `/api/producer/wishlist-summary/` | `GET` | `PRODUTOR`, `GESTOR`, `ADMIN` | Per-visitor wishlist summary anonymized under LGPD (`"João V."`) (`?mine=true\|false`). |
| `/api/analytics/o2o/` | `GET` | `PRODUTOR`, `GESTOR`, `ADMIN` | O2O funnel (`Wishlist × WhatsApp Inquiries`) by technique and piece (`?scope=mine\|association`), backed by migration `0005` SQL Views. |
| `/api/events/` & `/api/events/<pk>/` | `GET`, `POST`, `DELETE` | `GET` Public / Write Manager+ | Lists active events (auto-purging elapsed dates), creates events, and deletes manually. |
| `/api/announcements/`, `/api/tickets/`, `/api/audit-logs/` | `GET`, `POST`, `PATCH` | RBAC-filtered | Public announcements, internal ticketing, and administrative audit trail (latest 200 entries). |
| `/api/cooperative/store/` & `/<section>/` | `GET`, `PUT` | `GET` RBAC / `PUT` Producer+ | Reads and updates dynamic institutional sections. |
| `/api/produtos/` & `/api/eventos/` | `GET` | Public | Backward-compatible Portuguese read endpoints (`status="publicado"` / `ativo=True`). |

---

## 5. Environment Variables (`.env`) & Production Hardening

Copy `.env.example` to `.env`:

| Variable | Required in Prod (`DEBUG=False`) | Technical Behavior |
| :--- | :---: | :--- |
| `SECRET_KEY` | Yes | Django/JWT cryptographic key (boot aborts when `DEBUG=False` if missing or prefixed with `django-insecure-`). |
| `DEBUG` | Yes (`False`) | Disables local `dev_*` tokens and enforces `SECURE_CONTENT_TYPE_NOSNIFF`, `X_FRAME_OPTIONS="DENY"`, `SESSION_COOKIE_SECURE`, and `CSRF_COOKIE_SECURE`. |
| `ALLOWED_HOSTS` | Yes | Comma-separated allowed hosts (mandatory when `DEBUG=False`). |
| `DATABASE_URL` | Recommended | Single PostgreSQL URI (e.g., Supabase *Session Pooler* port `5432` or *Transaction Pooler* `6543` with `CONN_MAX_AGE=0` and automatic `sslmode=require` on remote hosts). Alternative: `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_PORT`, `DB_SSLMODE`. |
| `CORS_ALLOWED_ORIGINS` / `CSRF_TRUSTED_ORIGINS` | Yes | Comma-separated allowed Frontend SPA/PWA origins. |
| `GOOGLE_OAUTH_CLIENT_ID` | Recommended | Enforces strict `aud` claim verification on Google OAuth 2.0 ID Tokens at `/api/auth/google-sync/`. |

---

## 6. Local Setup, SQL Provisioning & Automated Tests

```bash
cd BACKEND
python -m venv venv
venv\Scripts\activate          # Linux/macOS: source venv/bin/activate
pip install -r requirements.txt
copy .env.example .env

# Apply migrations (0001 through 0005, including O2O SQL views) and verify settings
python manage.py migrate
python manage.py check

# Start development server at http://127.0.0.1:8000
python manage.py runserver
```

- **Supabase Hardening & Extended Views:** After running `migrate`, execute [`sql/supabase_o2o_hardening_and_views.sql`](sql/supabase_o2o_hardening_and_views.sql) in the Supabase *SQL Editor* to enable RLS on all `public` tables, revoke direct PostgREST `anon`/`authenticated` privileges, and install `vw_funil_o2o_associacao`, `vw_metricas_o2o_por_produtor`, and `fn_manutencao_cota_associacao()`.
- **Isolated Automated Test Suite (no external PostgreSQL network access required):**
  ```bash
  # Windows PowerShell:
  $env:USE_SQLITE_FOR_TESTS="1"; python manage.py test associacao --verbosity 2

  # Linux / macOS:
  USE_SQLITE_FOR_TESTS=1 python manage.py test associacao --verbosity 2
  ```
