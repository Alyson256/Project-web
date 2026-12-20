# Frontend SPA/PWA — Associação Julieta Barros

🌐 **Language / Idioma:** [**Português (BR)**](../../README.md) | **English (EN)**

> **Academic Context, Dual Licensing & Citation:** See the root [`Docs/README.en.md`](../../../Docs/README.en.md) (and [`CITATION.cff`](../../../CITATION.cff) / [`license.md`](../../../license.md)).
> **Full Specifications:** [Architecture & ERD](../../../Docs/ARQUITETURA_E_MODELAGEM.md) · [RBAC, LGPD & Gerontechnology](../../../Docs/SEGURANCA_LGPD_E_ACESSIBILIDADE.md) · [REST API Reference](../../../Docs/API_REFERENCE.md) · [Django Backend](../../../BACKEND/README.en.md)

Operational reference for the client layer (**React 19 + TypeScript `strict: true` + Vite 6 + Tailwind CSS v4 + PWA**): unified public showcase, 6 role-segmented dashboards (including isolated training sandboxes), gerontechnology accessibility engineering, and REST/JWT integration with the Django Backend.

![Digital Showcase Preview](img/preview.png)

---

## 1. Technology Stack & Versions (`package.json`)

| Component | Package / Version | Architectural Purpose |
| :--- | :--- | :--- |
| **Core UI & Typing** | `react@^19.0.1`, `typescript@~5.8.2` | Strict static type-checking (`strict: true`, `noFallthroughCasesInSwitch: true`) and accessible UI primitives. |
| **Bundler & Routing** | `vite@^6.2.3`, `react-router-dom@^7.18.2` | Dynamic `React.lazy` code-splitting by route and dashboard tab, plus dev proxying for `/api` and `/media`. |
| **Styling & Motion** | `tailwindcss@^4.1.14`, `framer-motion@^14.13.0`, `lucide-react@^0.546.0` | Custom `dark` and `high-contrast` variants (no root `html` CSS `filter`) and `reducedMotion="user"` compliance. |
| **PWA & Offline** | `vite-plugin-pwa@^1.3.0` (`injectManifest`) | Custom Service Worker (`src/sw.ts`) with `BroadcastChannel` telemetry and strict `Authorization` cache exclusion. |
| **Media & Exports** | Native HTML5 Canvas, SVG Data URI, UTF-8 BOM CSV, `@media print` | Client-side WebP/JPEG compression, zero-network deterministic SVG avatars, and `16pt` editorial print layouts. |

---

## 2. Directory Structure

```text
FRONTEND/
├── public/                      # PWA/maskable icons, robots.txt, and sitemap.xml
├── scripts/
│   ├── test-connections.mjs     # CLI diagnostics for .env variables and live Django REST connectivity
│   └── test-release.mjs         # Automated node --test suite (SEO, PWA build, strict TS & SW contracts)
├── src/
│   ├── components/
│   │   ├── ShowcaseProductCard.tsx # Unified product card shared across 4 views (public, visitor, wishlist, preview)
│   │   ├── AccessibilityMenu.tsx   # REM font scaling, high contrast, dyslexia font, letter spacing & TTS
│   │   ├── SalesReportModal.tsx    # O2O funnel report (Wishlist x WhatsApp Inquiries) for 16pt print & CSV
│   │   ├── SystemDiagnostics.tsx   # Interactive probe for network, storage, PWA, JWT, Django API & WebP engine
│   │   ├── ActivityLog.tsx         # Administrative audit timeline and 30-day media recycle bin
│   │   ├── landing/                # Public showcase sections and editorial community agenda
│   │   └── dashboard/              # Role-segmented views: visitor/, trainee/, producer/, adm/, shared/
│   ├── contexts/                # AuthContext, ProductContext, ThemeContext, LanguageContext, SpeechContext, ConsentContext
│   ├── data/                    # Catalog translations and isolated mock datasets strictly for training/offline modes
│   ├── documents/               # This document (READMEENG.MD) and preview.png
│   ├── hooks/                   # Domain hooks (useAdmDashboard, useProducerDashboard, useCooperativeDashboardStore)
│   ├── lib/                     # Canvas compression, local SVG avatars, agenda countdowns, WhatsApp & CSV helpers
│   ├── pages/                   # Landing.tsx, Login.tsx, and RBAC router Dashboard.tsx
│   ├── services/                # Unified HTTP REST client (djangoApi.ts, cooperativeStore.ts)
│   ├── sw.ts                    # Custom Service Worker
│   └── types/                   # Strict TypeScript interfaces (ProductItem, O2OIndicatorsResponse, SystemHealthSnapshot, etc.)
├── .env.example                 # Documented client environment template
├── tsconfig.json                # Strict TypeScript configuration
└── vite.config.ts               # Build chunking, PWA manifest, and /api + /media proxy -> 127.0.0.1:8000
```

---

## 3. Environment Variables (`.env.local`)

Copy `.env.example` to `.env.local`:

| Variable | Recommended Default | Technical Behavior |
| :--- | :--- | :--- |
| `VITE_USE_DJANGO` | `true` | Enables live REST persistence and RBAC against Django (`false` switches to standalone offline simulation). When `true`, transient network errors never inject mock items into cache. |
| `VITE_DJANGO_API_URL` / `VITE_API_URL` | `/api` | REST API base URL. Using `/api` in local dev routes through Vite's same-origin proxy (`http://127.0.0.1:8000`), avoiding CORS blocks and keeping Service Worker secure context active on `http://localhost:3000`. |
| `VITE_GOOGLE_CLIENT_ID` | *(OAuth2 Client ID)* | Enables direct Google OAuth 2.0 OIDC sign-in (`id_token` verified server-side at `/api/auth/google-sync/`). |
| `VITE_ASSOCIATION_WHATSAPP` | *(Optional, digits w/ area code)* | Institutional phone number used for general community workshop inquiries. |

---

## 4. Client Accessibility & Security Guarantees

- **Gerontechnology Ergonomics:** `48px–56px` minimum interactive touch targets, modal focus traps (`useFocusTrap`) with `Escape` key handling, `prefers-reduced-motion` support, native `Web Speech API` text-to-speech, and `16pt` `@media print` stylesheets enforcing `border-radius: 0 !important` on table headers.
- **Client Security & Privacy:** `SimpleJWT` tokens stored in `sessionStorage` (`potengi_django_jwt_v1`), strict exclusion of `Authorization` requests from Service Worker caches (`src/sw.ts`), 5-contacts/hour client WhatsApp rate limit, and locally generated SVG avatars with zero third-party requests.

---

## 5. Local Setup & Available NPM Scripts

```bash
cd FRONTEND
copy .env.example .env.local
npm install
npm run dev                    # Opens at http://localhost:3000
```

| Script | Executed Action |
| :--- | :--- |
| `npm run dev` | Starts Vite dev server at `http://localhost:3000` with HMR and `/api` + `/media` proxying. |
| `npm run lint` | Runs strict static TypeScript type-checking (`tsc --noEmit` with `strict: true`). |
| `npm run build` | Builds optimized production assets, `manifest.webmanifest`, and compiled Service Worker in `dist/`. |
| `npm run preview` | Locally serves the production `dist/` bundle on port `3000`. |
| `npm run clean` | Cross-platform removal of `dist/` (Windows/Linux/macOS). |
| `npm run test:release` | Runs 3 automated `node --test` suites: SEO/PWA assets, legacy-Firebase-free production bundle, and Service Worker/Django contracts. |
| `npm run test:system` | CLI diagnostics checking `.env` configuration and HTTP reachability of Django `/api/health/`. |
