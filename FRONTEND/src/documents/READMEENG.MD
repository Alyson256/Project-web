# Associação Julieta Barros — Digital Showcase & Community Management (Frontend SPA/PWA)

🌐 **Language / Idioma:** [**Português (BR)**](../../README.md) | **English (EN)**

> **Ecosystem Links:** [Fullstack Overview (EN)](../../../Docs/README.en.md) · [Visão Geral Fullstack (PT)](../../../README.md) · [Backend (EN)](../../../BACKEND/README.en.md) · [Backend (PT)](../../../BACKEND/readme.md) · [Scientific & Architectural Docs (`Docs/`)](../../../Docs/ARQUITETURA_E_MODELAGEM.md)

Modern **offline-capable Single Page Application (SPA) and Progressive Web App (PWA)** built with **React 19 + TypeScript (`strict: true`) + Vite 6 + Tailwind CSS v4** for **Associação Julieta Barros** and its **Rosa Mística Sales Department** (North Zone of Natal, RN, Brazil).

Designed around an **Online-to-Offline (O2O)** community association model, the frontend prioritizes **gerontechnology accessibility (older-adult usability)**, **assisted digital inclusion through training sandboxes**, and **strict LGPD compliance (Brazilian General Data Protection Law, Law No. 13.709/2018)**.

![Digital Showcase Preview](img/preview.png)

---

## Table of Contents

- [Overview](#overview)
- [Technologies](#technologies)
- [Role-Segmented Experiences (6-Tier RBAC)](#role-segmented-experiences-6-tier-rbac)
- [Architecture, Security, and LGPD Compliance](#architecture-security-and-lgpd-compliance)
- [Gerontechnology Accessibility and Usability](#gerontechnology-accessibility-and-usability)
- [Artificial Intelligence and Software Sustainability](#artificial-intelligence-and-software-sustainability)
- [Project Roadmap and Stages](#project-roadmap-and-stages)
- [Running Locally](#running-locally)
- [Available Scripts](#available-scripts)

---

## Overview

The Frontend provides a responsive digital storefront to showcase handcrafted pieces, promote community workshops, connect **Visitors and Producers via an interactive Wishlist**, and deliver role-tailored management dashboards adapted to varying levels of digital literacy. Financial transactions take place in person or via direct WhatsApp conversation with the creator, avoiding payment intermediary fees and minimizing personal data exposure.

---

## Technologies

- **Core UI & Routing:** React 19, TypeScript 5.8 (`strict: true`, `noFallthroughCasesInSwitch: true`), React Router v7 (route-level and tab-level lazy code-splitting).
- **Styling & Motion:** Tailwind CSS v4 (custom `dark` and `high-contrast` variants), Lucide React, Framer Motion (honoring OS `MotionConfig reducedMotion="user"`).
- **PWA & Offline Resilience:** `vite-plugin-pwa` with a custom `injectManifest` Service Worker (`src/sw.ts`), real-time `BroadcastChannel` connectivity telemetry, and strict cache isolation for authenticated requests.
- **Media & Visualization:** Adaptive client-side HTML5 Canvas image compression (WebP/JPEG with byte-budget balancing), deterministic local SVG initials avatars, UTF-8 BOM CSV exports, and Recharts.
- **Backend Integration:** Unified REST client (`src/services/djangoApi.ts`) wired to **Django REST Framework + PostgreSQL**, using **Google OAuth 2.0 (OIDC ID Token) + SimpleJWT** (zero Firebase SDK footprint in production bundles).

---

## Role-Segmented Experiences (6-Tier RBAC)

1. **Visitor (`visitante`):** Explores the Rosa Mística Showcase, saves and manages favorite pieces in the dedicated **My Wishlist** tab, browses the Community Agenda, History, and Announcements, and initiates direct WhatsApp chats with artisans.
2. **Artisan Trainee (`aprendiz`):** Isolated training sandbox featuring a step-by-step interactive onboarding tour, a 3-step learning checklist, and up to 5 practice pieces (strictly isolated from the public showcase).
3. **Management Trainee (`aprendiz_gestor`):** Simulated leadership dashboard with 4 guided tasks (text editing, photo upload, institutional video, and simulated piece approval).
4. **Production Team (`produtor`):** Guided 4-step product registration wizard (`ProductRegistrationWizard`), quick stock controls, **per-piece wishlist counters**, an LGPD-safe **Wishes by Visitor on Your Pieces** analytics section, and opt-in WhatsApp availability toggles.
5. **Management Team (`gestor`):** Editorial catalog approval or adjustment requests, trainee invitations and promotions (with rollback window), institutional story/gallery/video management, community agenda, and printable PDF/CSV contact reports (`SalesReportModal`).
6. **Technical Administrator (`adm`):** Technical ticket triage (with replies anonymized as `"Suporte técnico"`), 30-day media recycle bin, live connectivity diagnostics (`SystemDiagnostics`), and full administrative audit logs (`ActivityLog`).

---

## Architecture, Security, and LGPD Compliance

- **Clean Decoupling + Dev Proxy:** Communicates exclusively through standard JSON REST HTTP requests (`VITE_DJANGO_API_URL` / `VITE_API_URL`), backed by native `/api` and `/media` proxying in `vite.config.ts` and graceful standalone fallback (`VITE_USE_DJANGO=false`).
- **Authenticated Cache Isolation:** The custom Service Worker (`src/sw.ts`) skips writing to `API_CACHE` whenever a request carries an `Authorization` header, preventing private draft/review data from leaking on shared devices.
- **LGPD *by Design*:**
  - Explicit granular storage consent center (`CookieConsentCenter` / `ConsentContext`) prior to persisting showcase preferences.
  - Client-generated SVG initials avatars (`getArtistPhoto`) that never transmit user names or visitor IPs to external avatar services.
  - Client-side rate limit of 5 seller contacts/hour paired with server-side DRF throttling.
  - Producer wishlist summaries display only first name + surname initial (`"João V."`), keeping visitor emails and phone numbers private.

---

## Gerontechnology Accessibility and Usability

- **Visual Modes:** Light, Dark, and dedicated **High Contrast** mode (implemented without root CSS `filter`, keeping `position: fixed` navigation and modals intact).
- **Adaptive Typography:** 4 REM-based font-size scales, dyslexia-friendly font family toggle, and expanded letter-spacing options for older adults.
- **Auditory Assistance:** Native **Web Speech API** text-to-speech integration (`SpeechContext`).
- **Motor Ergonomics & Print:** Primary interactive controls enforce `48px–56px` minimum touch targets, modal focus traps (`useFocusTrap`), descriptive `aria-live` announcements, and a clean `16pt` editorial `@media print` stylesheet (forcing zero border-radius on printed tables and headers).

---

## Artificial Intelligence and Software Sustainability

- **Artificial Intelligence Assistance:** AI tools supported accessible UI/UX prototyping for older adults, proactive technical-debt auditing, O2O state modeling, and automated verification coverage.
- **Mitigating Maintenance-Absence Risks:** Eliminating heavy proprietary SDKs (~144 KiB PWA precache reduction after removing legacy Firebase bundles) and standardizing on mature open technologies (**React + Django + PostgreSQL**) ensures low hosting overhead, straightforward backups, and long-term maintainability for future volunteers and researchers.

---

## Project Roadmap and Stages

### Stage 1: UI/UX, Accessibility, and PWA Foundation (Completed)
- [x] Warm visual identity and *Mobile-First* layout.
- [x] Responsive Rosa Mística showcase with search, technique filters, and live availability tags.
- [x] Direct WhatsApp contact modals with login gate and hourly rate-limiting.
- [x] Role-segmented dashboards across all 6 access tiers (including training sandboxes).
- [x] Comprehensive accessibility suite (high contrast, font scaling, dyslexia font, TTS, and `16pt` editorial print layout).
- [x] Offline-ready PWA with custom Service Worker and real-time connectivity indicator.

### Stage 2: Fullstack Django REST & PostgreSQL Integration (Completed)
- [x] Python/Django 6.1 + DRF API integrated with the unified `djangoApi.ts` client.
- [x] Relational PostgreSQL schema (`PerfilMembro`, `Produto`, `DesejoVisitante`, `Evento`, `Aviso`, `Chamado`, `SecaoCooperativa`, `LogAuditoria`).
- [x] Server-verified Google OAuth 2.0 (`google-auth`) + `SimpleJWT` session management.
- [x] End-to-end **Wishlist** workflow (Visitors save pieces; Producers view per-piece wish counts and LGPD-anonymized per-visitor wish breakdowns).
- [x] Media pipeline combining client-side Canvas compression with server-side `Pillow` verification and disk file storage.
- [x] Automated test suites passing across Backend (`manage.py test`) and Frontend (`tsc --strict` + `test:release`).

### Stage 3: Cloud Production Deployment & Continuous Observability (Next Phase)
- [ ] Cloud deployment with managed PostgreSQL and S3/Cloudflare R2 object storage for `/media/`.
- [ ] Automated database backup schedules and GitHub Actions CI/CD pipeline.

---

## Running Locally

### Prerequisites
- **Node.js 18+** and **npm**
- *(Optional for fullstack persistence)* Django server running at `http://127.0.0.1:8000` — see [../../../BACKEND/README.en.md](../../../BACKEND/README.en.md).

### Steps
```bash
cd FRONTEND
copy .env.example .env.local
npm install
npm run dev
```
Open `http://localhost:3000`. To run in standalone frontend-only simulation mode without Django, set `VITE_USE_DJANGO=false` in `.env.local`.

---

## Available Scripts

- `npm run dev`: Starts the Vite dev server on `http://localhost:3000` with HMR and automatic `/api` & `/media` proxying.
- `npm run build`: Builds the production bundle and generates the PWA manifest + Service Worker in `dist/`.
- `npm run preview`: Locally previews the production build in `dist/`.
- `npm run lint`: Runs strict TypeScript type-checking (`tsc --noEmit` with `strict: true`).
- `npm run clean`: Cross-platform removal of `dist/` (Windows/Linux/macOS).
- `npm run test:release`: Verifies mandatory SEO/PWA assets, webmanifest compliance, legacy-SDK absence, and Service Worker auth isolation.
- `npm run test:system`: Runs CLI diagnostics checking environment variables and live Django REST connectivity.
