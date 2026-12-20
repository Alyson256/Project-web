# Associação Julieta Barros — O2O Digital Platform, Rosa Mística Showcase & Community Management

🌐 **Language / Idioma:** [**Português (BR)**](../README.md) | **English (EN)**

> **Ecosystem Documentation:**
> - **Layer Operations (Setup, Versions & `.env`):** [Frontend PWA (EN)](../FRONTEND/src/documents/READMEENG.MD) · [Frontend (PT)](../FRONTEND/README.md) · [Backend Django REST (EN)](../BACKEND/README.en.md) · [Backend (PT)](../BACKEND/readme.md)
> - **Scientific Specifications (`Docs/`):** [Architecture, ADRs, ERD & Workflows](ARQUITETURA_E_MODELAGEM.md) · [RBAC, LGPD, Gerontechnology & Validation Matrix](SEGURANCA_LGPD_E_ACESSIBILIDADE.md) · [Complete REST API Reference](API_REFERENCE.md)

![Digital Showcase Preview — Associação Julieta Barros](../FRONTEND/src/documents/img/preview.png)

---

## 1. Socio-Technical Context & University Extension Framework

Traditional community craft associations simultaneously face age-related digital-literacy barriers, online invisibility, and marketplace transaction fees incompatible with small-batch handmade production. Addressing this real-world challenge while preserving direct human craft relations, this project delivers a **Fullstack O2O (*Online-to-Offline*)** platform: a curated digital showcase captures visitor interest through an interactive **Wishlist** and connects buyers directly with creators via WhatsApp, retaining 100% of craft revenue within the community.

- **Extension Affiliation:** University Technology Extension Project in Computing & Information Technology (**Faculdade Gran**), combining *Design Science Research* and participatory territorial impact.
- **Community Partner:** **Associação Julieta Barros** and **Rosa Mística Sales Department** (Natal, RN, Brazil — red clay pottery, bobbin lace, macramé, and natural fiber weaving).
- **UN Sustainable Development Goals (2030 Agenda):** **SDG 8** (*Decent Work and Economic Growth*), **SDG 10** (*Reduced Inequalities*), and **SDG 11** (*Cultural Heritage Preservation*).

---

## 2. Key Architectural & Social Differentiators

- **Gerontechnology & Accessibility (WCAG 2.1 AA):** Minimum `48px–56px` touch targets, root-filter-free High Contrast mode, dynamic REM font scaling, dyslexia-friendly font toggle, *Web Speech API* text-to-speech, and `16pt` editorial print layouts (`@media print`).
- **Zero-Risk Digital Inclusion Sandboxes:** Two isolated practice roles (`Artisan Trainee` and `Management Trainee`) enable hands-on onboarding without risking live public catalog data.
- **Zero-Fee O2O Demand Model:** Unified editorial product cards (`ShowcaseProductCard`), auto-expiring community workshop agenda, and opt-in direct WhatsApp connection between visitors and artisans.
- **LGPD *by Design* & 6-Tier Server RBAC:** Server-verified Google OAuth 2.0 + `SimpleJWT` (`10/10` automated security tests), visitor anonymization (`"João V."`), local deterministic SVG avatars, and authenticated cache isolation in the PWA *Service Worker* (`3/3` release checks).
- **Zero-Cost SQL Demand Analytics:** PostgreSQL/Supabase relational views (`0005_indicadores_o2o_views.py` and [`BACKEND/sql/`](../BACKEND/sql/supabase_o2o_hardening_and_views.sql)) cross-referencing **Wishlist × WhatsApp Inquiries** by craft technique and piece (`GET /api/analytics/o2o/`) with zero extra row-quota overhead.

---

## 3. System Architecture Overview

```mermaid
flowchart LR
  Client["Frontend SPA/PWA\nReact 19 · TypeScript Strict · Tailwind v4"]
  API["Backend REST API\nDjango 6.1 · DRF · OAuth2 + SimpleJWT"]
  DB[("PostgreSQL / Supabase\nRLS + O2O Analytical Views")]
  Media[("Storage /media/\nPillow-Verified Photography")]

  Client <-->|"JSON REST + Bearer JWT"| API
  API --> DB
  API --> Media
```

> **Full Modeling, ADRs & Contracts:** For the complete **Entity-Relationship Diagram (ERD)**, editorial state machines, and sequence flows, see [**`Docs/ARQUITETURA_E_MODELAGEM.md`**](ARQUITETURA_E_MODELAGEM.md). The RBAC/LGPD matrix and validation evidence table are documented in [`Docs/SEGURANCA_LGPD_E_ACESSIBILIDADE.md`](SEGURANCA_LGPD_E_ACESSIBILIDADE.md), endpoint schemas in [`Docs/API_REFERENCE.md`](API_REFERENCE.md), and pinned versions/`.env` variables in [`BACKEND/README.en.md`](../BACKEND/README.en.md) and [`FRONTEND/src/documents/READMEENG.MD`](../FRONTEND/src/documents/READMEENG.MD).

---

## 4. Reproducibility (Quick Local Execution)

**Prerequisites:** `Python 3.12+`, `Node.js 18+`, and `PostgreSQL 15+` (local instance or Supabase `DATABASE_URL` with `sslmode=require`).

```bash
# 1. Backend (http://127.0.0.1:8000 — .env variable reference in BACKEND/README.en.md)
cd BACKEND
python -m venv venv
venv\Scripts\activate          # Linux/macOS: source venv/bin/activate
pip install -r requirements.txt
copy .env.example .env         # Set SECRET_KEY and DATABASE_URL (or DB_*)
python manage.py migrate
python manage.py runserver

# 2. Frontend in a second terminal (http://localhost:3000 — auto-proxies /api and /media)
cd FRONTEND
copy .env.example .env.local
npm install
npm run dev
```

*(On Windows, once `venv`, `node_modules`, and `.env` files are initialized, [`start.bat`](../start.bat) runs migrations and launches both servers automatically).*

```bash
# 3. Automated Verification & Test Suites (USE_SQLITE_FOR_TESTS=1 runs offline without external DB)
cd BACKEND && USE_SQLITE_FOR_TESTS=1 python manage.py test associacao --verbosity 2
cd ../FRONTEND && npm run lint && npm run build && npm run test:release
```

---

## 5. Community Governance, Ethics & Licensing

- **Data Sovereignty & Continuity (*Handover*):** All operational data belongs to **Associação Julieta Barros**, featuring self-service **UTF-8 CSV** and **`16pt` PDF** dashboard exports, `pg_dump`-portable standard **PostgreSQL**, and idempotent SQL provisioning ([`BACKEND/sql/supabase_o2o_hardening_and_views.sql`](../BACKEND/sql/supabase_o2o_hardening_and_views.sql)) with zero vendor lock-in. Incoming extension students or volunteer maintainers simply initialize `.env.example`, verify the test suites in Section 4, and rotate `SECRET_KEY` and database credentials bound to the association's institutional account.
- **Explicit Dual Licensing ([`../license.md`](../license.md)):** All **software source code and engineering documentation** are released under the **MIT License**. Conversely, **photographs, community names/marks (*Associação Julieta Barros* and *Rosa Mística*), historical narratives, curatorial texts, and handcrafted works** are **not** covered by the MIT License and remain the exclusive cultural, moral, and intellectual property of the artisans and the association (commercial reuse and AI training are prohibited without prior written authorization).

---

## 6. How to Cite this Work

Machine-readable citation metadata is available in [`../CITATION.cff`](../CITATION.cff), enabling GitHub's native **"Cite this repository"** button (APA & BibTeX).

> **APA:** Araújo, A. (2026). *Associação Julieta Barros — Plataforma Digital O2O, Vitrine Rosa Mística e Gestão Comunitária* (Version 1.0.6) [Computer software]. GitHub. https://github.com/Alyson256/Project-web

```bibtex
@software{araujo2026julietabarros,
  author       = {Ara{\'u}jo, Alyson},
  title        = {{Associa{\c{c}}{\~a}o Julieta Barros --- Plataforma Digital O2O, Vitrine Rosa M{\'i}stica e Gest{\~a}o Comunit{\'a}ria}},
  version      = {1.0.6},
  year         = {2026},
  month        = dec,
  publisher    = {GitHub},
  url          = {https://github.com/Alyson256/Project-web},
  note         = {University Technology Extension Project (Faculdade Gran) in partnership with Associa{\c{c}}{\~a}o Julieta Barros, Natal/RN, Brazil}
}
```
