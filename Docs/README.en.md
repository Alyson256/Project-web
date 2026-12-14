# Associação Julieta Barros — O2O Digital Platform, Rosa Mística Showcase & Community Management (Fullstack)

🌐 **Language / Idioma:** [**Português (BR)**](../README.md) | **English (EN)**

> **Quick Documentation Navigation (EN / PT):**
> - **Fullstack Monorepo:** [English](README.en.md) · [Português (Root)](../README.md)
> - **Frontend (React 19 + PWA):** [English](../FRONTEND/src/documents/READMEENG.MD) · [Português](../FRONTEND/README.md)
> - **Backend (Django 6.1 + DRF + PostgreSQL):** [English](../BACKEND/README.en.md) · [Português](../BACKEND/readme.md)
> - **Scientific & Technical Reference (`Docs/`):** [Architecture, ERD & State Machines](ARQUITETURA_E_MODELAGEM.md) · [RBAC, LGPD Privacy & Gerontechnology Accessibility](SEGURANCA_LGPD_E_ACESSIBILIDADE.md) · [Complete REST API Reference](API_REFERENCE.md)

---

![Digital Showcase Preview — Associação Julieta Barros](../FRONTEND/src/documents/img/preview.png)

## 1. Research & Social-Technical Context

This **Fullstack** web platform was engineered for **Associação Julieta Barros** and its **Rosa Mística Sales Department** (North Zone of Natal, RN, Brazil). It operationalizes an **Online-to-Offline (O2O)** digital showcase and community governance model tailored for community artisan associations (red clay pottery, bobbin lace, macramé, and natural fiber weaving).

Rather than imposing complex online payment gateways and transaction fees on artisans, the system acts as a **curated digital storefront, assisted digital-inclusion environment, and direct demand-generation channel**: visitors browse verified pieces, save favorites to a **Wishlist**, and initiate direct WhatsApp conversations with the creator, while artisans track demand per piece and per visitor under strict **LGPD (Brazilian General Data Protection Law, Law No. 13.709/2018)** safeguards.

### Core Engineering Pillars
1. **Gerontechnology & Cognitive/Motor Accessibility:** Minimum `48px–56px` touch targets, native High-Contrast mode (preserving `position: fixed`), dynamic REM typography scaling, dyslexia-friendly font toggle, integrated Web Speech API text-to-speech, modal keyboard focus traps, and `16pt` editorial print stylesheets (`@media print`).
2. **Zero-Risk Digital Inclusion Sandboxes:** Two dedicated training roles (`Artisan Trainee` and `Management Trainee`) provide guided, isolated practice environments where newcomers rehearse product registration and content curation without risking live public data.
3. **LGPD *by Design* & 6-Tier Server-Enforced RBAC:** Data minimization, opt-in WhatsApp disclosure, LGPD-anonymized visitor labels in producer wishlist analytics (`"João V."`), deterministic client-side SVG avatars (zero IP/name leakage to external avatar APIs), and strict server-side privilege isolation in Django.
4. **Long-Term Software Sustainability:** Decoupled architecture built strictly on mature, open web standards (**React + TypeScript + Django REST + PostgreSQL**), avoiding proprietary BaaS vendor lock-in and supporting offline-first resilience via a custom PWA Service Worker.

---

## 2. Fullstack System Architecture

```mermaid
flowchart LR
  subgraph Client["Client Layer (FRONTEND — React 19 + TypeScript + Vite PWA)"]
    UI["Public Showcase & Role-Segmented Dashboards (6 Tiers)"]
    SW["Custom Service Worker (sw.ts)\nPublic Read Cache + Auth Isolation"]
    Ctx["AuthProvider + ProductContext\nReactive Catalog & Wishlist State"]
  end

  subgraph Server["Server Layer (BACKEND — Python + Django 6.1 + DRF)"]
    Auth["Google OAuth 2.0 Verifier (google-auth)\n+ SimpleJWT Issuer (HS256)"]
    API["DRF Views & Serializers\nRBAC Enforcement + Rate Throttling"]
    Media["Media Engine (Pillow)\nBase64/Multipart -> Verified Disk Files"]
  end

  subgraph Data["Relational & Media Persistence"]
    PG[("PostgreSQL (julieta_db)\nReferential Integrity & ORM Aggregations")]
    FS[("MEDIA_ROOT (/media/)\nOptimized Product & Gallery Photography")]
  end

  UI --> Ctx
  Ctx <-->|"HTTP REST JSON\nAuthorization: Bearer <JWT>"| SW
  SW <--> API
  Ctx <-->|"POST /api/auth/google-sync/"| Auth
  API --> Media
  API --> PG
  Auth --> PG
  Media --> FS
```

---

## 3. Technology Stack

| Layer | Core Technologies | Architectural Role |
| :--- | :--- | :--- |
| **Frontend SPA & PWA** | React 19, TypeScript 5.8 (`strict: true`), Vite 6, Tailwind CSS v4, React Router v7, Framer Motion, Lucide React, `vite-plugin-pwa` | Accessible UI, route/role code-splitting, client-side HTML5 Canvas image compression (WebP/JPEG), and offline resilience. |
| **Backend & REST API** | Python 3, Django 6.1.3, Django REST Framework 3.18.3, `django-cors-headers`, `python-dotenv`, `Pillow` 13 | Domain rules, editorial catalog approval workflow, media integrity validation (5 MB cap), audit logging, and 6-tier RBAC. |
| **Authentication & Security** | Google OAuth 2.0 (`google-auth`), `djangorestframework-simplejwt` (`PyJWT`), DRF Throttling | Cryptographic server-side Google ID Token verification and stateless Django-signed JWT sessions (zero Firebase SDK footprint). |
| **Database** | PostgreSQL (`psycopg2-binary`) + in-memory SQLite support for isolated test execution | Normalized relational schema covering members, products, visitor wishlists (`UniqueConstraint`), events, announcements, tickets, and audit logs. |

---

## 4. Repository Structure (`branch: fullstack`)

```text
Project-web/
├── BACKEND/                         # Django REST + PostgreSQL API Server
│   ├── associacao/                  # Main association domain application
│   │   ├── migrations/              # Versioned schema migrations (0001 through 0004)
│   │   ├── admin.py                 # Django Admin configuration for board governance
│   │   ├── authentication.py        # SimpleJWT authenticator + Google OAuth2 verifier
│   │   ├── media_utils.py           # Pillow verification & Data-URL-to-file persistence
│   │   ├── models.py                # Relational models, 6-tier RBAC & uniqueness constraints
│   │   ├── serializers.py           # JSON contracts (1:1 Frontend & legacy Portuguese DTOs)
│   │   ├── tests.py                 # Automated test suite (RBAC, OAuth2, media, LGPD, wishlist)
│   │   ├── urls.py                  # Trailing-slash-tolerant REST routing
│   │   └── views.py                 # Catalog, member, wishlist, event, ticket & audit endpoints
│   ├── core/                        # Project settings, CORS, SimpleJWT, DRF & root URLconf
│   ├── .env.example                 # Documented server environment template
│   ├── readme.md                    # Backend Documentation (PT-BR)
│   ├── README.en.md                 # Backend Documentation (EN-US)
│   └── requirements.txt             # Pinned Python dependencies (UTF-8)
├── FRONTEND/                        # React + TypeScript + Vite SPA/PWA Client
│   ├── public/                      # PWA icons, maskable assets, robots.txt & sitemap.xml
│   ├── scripts/                     # CLI connectivity diagnostics & release verification tests
│   ├── src/
│   │   ├── components/              # Accessible UI components, Showcase & Role Dashboards
│   │   ├── contexts/                # AuthProvider, ProductContext, Theme, Language, Speech, Consent
│   │   ├── documents/               # READMEENG.MD (EN-US) & showcase preview image
│   │   ├── hooks/                   # Domain hooks (Producer, Manager/Admin, Visitor, PWA)
│   │   ├── lib/                     # Canvas compression, local SVG avatars, CSV export, WhatsApp
│   │   ├── pages/                   # Landing, Login & protected Dashboard router
│   │   ├── services/                # Unified REST client (djangoApi, cooperativeStore, OAuth2)
│   │   ├── sw.ts                    # Custom Service Worker with connectivity broadcasting
│   │   └── types/                   # Strict TypeScript domain interfaces
│   ├── .env.example                 # Documented client environment template
│   └── README.md                    # Frontend Documentation (PT-BR)
├── Docs/                            # Scientific, architectural & API specification documents
│   ├── README.en.md                 # This document (Fullstack Overview EN-US)
│   ├── ARQUITETURA_E_MODELAGEM.md   # System Architecture, ERD, Data Dictionary & State Machines
│   ├── SEGURANCA_LGPD_E_ACESSIBILIDADE.md # RBAC Matrix, LGPD Privacy & Gerontechnology Engineering
│   └── API_REFERENCE.md             # Complete REST API Endpoint Specification
├── start.bat                        # Windows launcher (auto-runs migrations + starts Backend & Frontend)
├── license.md                       # MIT License
└── README.md                        # Fullstack Overview (PT-BR)
```

---

## 5. Key End-to-End Functional Workflows

1. **Rosa Mística Public Showcase & Community Agenda (`/`):** Exposes exclusively approved pieces (`status = "publicado"`), craft technique filters, price sorting, community workshops/courses, institutional history, and photo gallery.
2. **Visitor ↔ Producer Wishlist Flow:**
   - **Visitor:** saves or removes favorite pieces directly from the Public Showcase or within the dedicated **My Wishlist** dashboard tab, backed by a relational `UniqueConstraint(visitante, produto)` preventing duplicate inflation.
   - **Producer:** views wishlist counts on every piece card plus a **Wishes by Visitor on Your Pieces** summary card showing how many of their pieces each visitor saved, using LGPD-anonymized labels (e.g., `"João V."`, never exposing visitor emails or phone numbers).
3. **O2O Direct WhatsApp Contact:** Requires authentication to protect artisans, enforces a 5-contacts/hour client rate limit, increments `contatos_recebidos` for association demand reports, and reveals phone numbers strictly when the producer explicitly opted in and enabled active availability.
4. **Editorial Curation Pipeline:** Producer submissions enter `em_revisao` (locking concurrent edits); Managers either **Approve** (`publicado`) or **Request Adjustment** (`ajuste_solicitado` with written feedback, returning to `em_revisao` once edited).
5. **Team Governance, Training & Audit Trail:** Promotion of visitors into `Artisan Trainee` (3 steps) or `Management Trainee` (4 tasks), promotion rollback window, internal help/technical tickets (with Technical Admin replies anonymized as `"Suporte técnico"`), media recycle bin, and immutable `LogAuditoria` records.

---

## 6. Running the Fullstack Project Locally

### Prerequisites
- **Python 3.12+** and **PostgreSQL 15+** (with a local `julieta_db` database)
- **Node.js 18+** and **npm**

### Step 1 — Backend Setup (`BACKEND/`)
```bash
cd BACKEND
python -m venv venv
# Windows:
venv\Scripts\activate
# Linux/macOS:
# source venv/bin/activate

pip install -r requirements.txt
copy .env.example .env   # Configure DB_PASSWORD and SECRET_KEY for your PostgreSQL instance
python manage.py migrate
python manage.py runserver
```
The Django API server runs at `http://127.0.0.1:8000` (`/api/` and `/admin/`).

### Step 2 — Frontend Setup (`FRONTEND/`)
```bash
cd FRONTEND
copy .env.example .env.local
npm install
npm run dev
```
Open `http://localhost:3000`. Vite automatically proxies `/api` and `/media` to `http://127.0.0.1:8000` during local development.

### Windows One-Click Startup (`start.bat`)
Once `venv`, `node_modules`, and `.env` files are configured, running `start.bat` from the repository root automatically applies pending database migrations (`python manage.py migrate --noinput`) and launches both Django and Vite terminals.

---

## 7. Automated Quality & Verification Suites

```bash
# 1. Backend automated test suite (RBAC, OAuth2/JWT, editorial lifecycle, media, LGPD & Wishlist)
cd BACKEND
python manage.py test associacao --verbosity 2

# 2. Frontend strict TypeScript check (strict: true), PWA build & release verification
cd ../FRONTEND
npm run lint
npm run build
npm run test:release
npm run test:system
```

---

## 8. License

Distributed under the **MIT License**. See [license.md](../license.md) for details.
