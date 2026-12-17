# Backend REST API — Associação Julieta Barros

🌐 **Language / Idioma:** [**Português (BR)**](readme.md) | **English (EN)**

> **Ecosystem Links:** [Fullstack Overview (EN)](../Docs/README.en.md) · [Visão Geral Fullstack (PT)](../README.md) · [Frontend (EN)](../FRONTEND/src/documents/READMEENG.MD) · [Frontend (PT)](../FRONTEND/README.md) · [Detailed API Reference](../Docs/API_REFERENCE.md)

RESTful API, **6-tier Role-Based Access Control (RBAC)** engine, editorial catalog curation pipeline, media verification service, and relational persistence layer built with **Python + Django + Django REST Framework + PostgreSQL** for **Associação Julieta Barros** and its **Rosa Mística Sales Department**.

---

## 1. Technology Stack

| Component | Package / Version | Architectural Purpose |
| :--- | :--- | :--- |
| **Web Framework** | `Django==6.1.3` | Relational ORM, schema migrations, HTTP security headers, and Django Admin governance. |
| **REST API** | `djangorestframework==3.18.3` | JSON serialization, `APIView`/`ViewSets`, permission enforcement, and Rate Throttling. |
| **JWT & Google OAuth 2.0** | `djangorestframework_simplejwt==5.5.1`, `google-auth==2.63.1`, `PyJWT==2.15.1` | Server-side cryptographic verification of Google OAuth2 ID Tokens (via native `urllib` transport) and Django-signed `SimpleJWT` token pairs. |
| **Database** | `psycopg2-binary==2.9.13` (PostgreSQL) | Relational ACID persistence (`julieta_db`), plus isolated in-memory SQLite mode (`USE_SQLITE_FOR_TESTS=1`) for fast automated testing. |
| **Media Engine** | `pillow==13.0.0` | Binary image integrity verification (JPG, PNG, WebP up to 5 MB) and automatic Base64 Data-URL-to-file storage under `MEDIA_ROOT`. |
| **CORS & Environment** | `django-cors-headers==4.9.0`, `python-dotenv==1.2.4` | Strict cross-origin policy enforcement and `.env` secret management. |

---

## 2. Directory Structure

```text
BACKEND/
├── associacao/                  # Core association domain application
│   ├── migrations/              # Database schema evolution (0001 through 0004)
│   │   ├── 0001_initial.py
│   │   ├── 0002_perfilmembro_refactor.py
│   │   ├── 0003_aviso_secaocooperativa_alter_evento_options_and_more.py
│   │   └── 0004_desejovisitante.py
│   ├── admin.py                 # Django Admin configuration for all 8 models
│   ├── authentication.py        # CooperativeJWTAuthentication + Google OAuth2 verifier
│   ├── media_utils.py           # Base64 Data URL decoding & Pillow image verification
│   ├── models.py                # Relational entities, 6-tier RBAC & UniqueConstraints
│   ├── serializers.py           # 1:1 Frontend TypeScript DTOs + backward-compatible PT-BR DTOs
│   ├── tests.py                 # Automated test suite (8 tests covering RBAC, auth, media & wishlist)
│   ├── urls.py                  # Trailing-slash-tolerant REST URL routing (/?$)
│   └── views.py                 # Business rules, editorial workflow, wishlist, tickets & audit logs
├── core/                        # Global Django configuration
│   ├── settings.py              # Environment hardening (.env), DRF, SimpleJWT, CORS & MEDIA
│   ├── urls.py                  # Root URLconf (/admin/, /api/, /media/)
│   ├── asgi.py / wsgi.py        # ASGI/WSGI deployment entrypoints
├── .env.example                 # Documented environment variable template
├── manage.py                    # Django CLI entrypoint
├── readme.md                    # Portuguese Backend Documentation
├── README.en.md                 # This document (EN-US)
└── requirements.txt             # Pinned Python dependencies (UTF-8)
```

---

## 3. Relational Domain Models & RBAC

### 3.1 Domain Entities (`associacao/models.py`)
1. **`PerfilMembro` (`OneToOneField -> auth.User`):** Extends Django's user model with **6 system roles** (`ADMIN`, `GESTOR`, `PRODUTOR`, `APRENDIZ`, `APRENDIZ_GESTOR`, `VISITANTE`), bidirectionally and case-insensitively mapped to Frontend roles (`adm`, `gestor`, `produtor`, `aprendiz`, `aprendiz_gestor`, `visitante`). Stores opt-in WhatsApp settings (`telefone_whatsapp`, `whatsapp_autorizado`, `receber_contatos_agora`) and training progress metadata.
2. **`Produto`:** Artisan craft piece linked to its `PerfilMembro` creator, tracking `nome`, `tecnica`, `categoria`, `descricao`, `preco`, `estoque`, `disponivel`, `imagem` (`ImageField`), `contatos_recebidos`, and the editorial state machine (`rascunho`, `em_revisao`, `ajuste_solicitado`, `publicado`) + `feedback_ajuste`.
3. **`DesejoVisitante`:** Relational **Wishlist** join table (`visitante` ↔ `produto`) enforcing `UniqueConstraint(fields=["visitante", "produto"])` to prevent duplicate count inflation and power per-visitor demand analytics for artisans using LGPD-anonymized labels (`"João V."`).
4. **`Evento`:** Community courses, workshops, and fairs (`titulo`, `tipo`, `descricao`, `data_hora`, `local`, `instrutor`, `vagas`, `ativo`, `imagem`).
5. **`Aviso`:** Association and community announcements (`Mudança`, `Publicação`, `Aviso`).
6. **`Chamado`:** Internal producer help requests (`categoria="produtor"`) and technical support tickets (`categoria="tecnico"`), including message threads and technical approval workflows.
7. **`SecaoCooperativa`:** Structured JSON persistence for dynamic institutional sections (`siteContent`, `trash`, `promotions`, `publicEvents`), automatically converting Base64 gallery/team photos into verified disk files under `/media/galeria/`.
8. **`LogAuditoria`:** Immutable audit trail for administrative actions (promotions, rollbacks, piece approvals/adjustments, deletions, and content edits), anonymizing `ADMIN` actions under `"Suporte técnico"`.

---

## 4. REST API Endpoint Summary (`/api/`)

> Full request/response schemas and status codes are documented in [Docs/API_REFERENCE.md](../Docs/API_REFERENCE.md). All routes accept requests with or without a trailing slash (`/`).

| Route | Methods | Minimum Role | Description |
| :--- | :--- | :--- | :--- |
| `/api/health/` | `GET`, `HEAD` | Public | Verifies application health and active database connectivity. |
| `/api/auth/google-sync/` & `/api/auth/sync/` | `POST` | Public (Google Token/JWT) | Verifies Google ID Token via `google-auth`, syncs `PerfilMembro` (defaulting new accounts to `visitante`), and issues Django `SimpleJWT` tokens. |
| `/api/cooperative/members/` | `GET` | `GESTOR` or `ADMIN` | Lists active association members and training progress. |
| `/api/cooperative/members/me/contact/` | `GET`, `PATCH` | `PRODUTOR`, `GESTOR`, `ADMIN` | Reads or updates WhatsApp number, LGPD consent, and live availability. |
| `/api/cooperative/members/<id>/role/` | `PATCH` | `GESTOR` or `ADMIN` | Updates member role/progress with audit logging (**blocks** self-modification and prevents `GESTOR` from granting or modifying `ADMIN`). |
| `/api/products/` | `GET`, `POST` | `GET` Public* / `POST` Producer+ | Lists catalog items (public sees `publicado` only; producers also see their own; managers see all) with ORM-annotated `wishlistCount`. `POST` submits a piece as `em_revisao`. |
| `/api/products/<pk>/` | `GET`, `PATCH`, `DELETE` | Owner (if not `em_revisao`) or Manager+ | Retrieves, edits, or deletes a piece. Editing an `ajuste_solicitado` piece automatically resubmits it to `em_revisao`. |
| `/api/products/<pk>/approve/` | `POST` | `GESTOR` or `ADMIN` | Approves a piece (`status="publicado"`), clears adjustment feedback, and writes an audit log. |
| `/api/products/<pk>/request-adjustment/` | `POST` | `GESTOR` or `ADMIN` | Transitions a piece to `ajuste_solicitado` with mandatory feedback and writes an audit log. |
| `/api/products/<pk>/register-contact/` | `POST` | Public | Atomically increments (`F("contatos_recebidos") + 1`) WhatsApp inquiry count. |
| `/api/wishlist/` | `GET` | Authenticated | Returns saved published `productIds` in the current user's Wishlist. |
| `/api/products/<pk>/wishlist/` | `POST`, `DELETE` | Authenticated | Idempotently adds, toggles, or removes a published piece from the user's Wishlist. |
| `/api/producer/wishlist-summary/` | `GET` | `PRODUTOR`, `GESTOR`, `ADMIN` | Returns total wishes on the producer's pieces and how many wishes each visitor placed (LGPD-anonymized visitor label + wished piece titles). |
| `/api/analytics/o2o/` | `GET` | `PRODUTOR`, `GESTOR`, `ADMIN` | O2O Aggregated Indicators (Wishlist × WhatsApp Inquiries) by craft technique and piece, backed by SQL Views `vw_indicadores_o2o_tecnica` and `vw_indicadores_o2o_peca`. |
| `/api/events/`, `/api/announcements/` | `GET`, `POST` | `GET` Public / `POST` Manager+ | Community events agenda and announcements board. |
| `/api/tickets/`, `/api/tickets/<pk>/status/` | `GET`, `POST`, `PATCH` | Internal roles (non-Visitor) | Producer Q&A and technical support ticketing. |
| `/api/audit-logs/` | `GET` | `GESTOR` or `ADMIN` | Returns the 200 most recent administrative audit entries. |
| `/api/cooperative/store/`, `/<section>/` | `GET`, `PUT` | `GET` RBAC-filtered / `PUT` Producer+ | Reads and persists institutional sections (`siteContent`, `trash`, `promotions`, etc.). |
| `/api/produtos/`, `/api/eventos/` | `GET` | Public | Backward-compatible Portuguese read endpoints filtered by `status="publicado"` / `ativo=True`. |

---

## 5. Local Configuration & Automated Testing

### Environment Hardening (`.env`)
Copy `.env.example` to `.env`. When `DEBUG=False`, Django refuses to boot if `SECRET_KEY` is missing or starts with `django-insecure-`, or if `ALLOWED_HOSTS` is empty, and automatically enables `SECURE_CONTENT_TYPE_NOSNIFF`, `X_FRAME_OPTIONS = "DENY"`, `SESSION_COOKIE_SECURE`, and `CSRF_COOKIE_SECURE`.

### Key Commands
```bash
# Apply migrations to PostgreSQL configured in .env
python manage.py migrate

# Validate Django configuration
python manage.py check

# Run the complete automated test suite (isolated in-memory SQLite)
# Windows PowerShell:
$env:USE_SQLITE_FOR_TESTS="1"; python manage.py test associacao --verbosity 2

# Linux / macOS:
USE_SQLITE_FOR_TESTS=1 python manage.py test associacao --verbosity 2
```
