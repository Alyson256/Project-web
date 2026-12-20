# Frontend SPA/PWA — Associação Julieta Barros

🌐 **Idioma / Language:** **Português (BR)** | [**English Version (EN)**](src/documents/READMEENG.MD)

> **Contexto Acadêmico, Licenciamento e Citação:** Consulte o [`README.md` raiz](../README.md) (e [`CITATION.cff`](../CITATION.cff) / [`license.md`](../license.md)).
> **Especificações Completas:** [Arquitetura & MER](../Docs/ARQUITETURA_E_MODELAGEM.md) · [RBAC, LGPD e Gerontecnologia](../Docs/SEGURANCA_LGPD_E_ACESSIBILIDADE.md) · [Referência da API](../Docs/API_REFERENCE.md) · [Backend Django](../BACKEND/readme.md)

Documentação operacional da camada cliente (**React 19 + TypeScript `strict: true` + Vite 6 + Tailwind CSS v4 + PWA**): vitrine pública unificada, 6 painéis segmentados por papel (incluindo *sandboxes* de treino), acessibilidade gerontecnológica e integração REST/JWT com o Backend Django.

![Preview da Vitrine Digital](src/documents/img/preview.png)

---

## 1. Stack Tecnológica e Versões (`package.json`)

| Componente | Pacote / Versão | Papel Técnico na Camada |
| :--- | :--- | :--- |
| **Núcleo UI & Tipagem** | `react@^19.0.1`, `typescript@~5.8.2` | Compilação estática estrita (`strict: true`, `noFallthroughCasesInSwitch: true`) e componentes acessíveis. |
| **Bundler & Roteamento** | `vite@^6.2.3`, `react-router-dom@^7.18.2` | *Code-splitting* dinâmico (`React.lazy`) por rota e por aba de painel, mais proxy dev para `/api` e `/media`. |
| **Estilização & Animação** | `tailwindcss@^4.1.14`, `framer-motion@^14.13.0`, `lucide-react@^0.546.0` | Variantes customizadas `dark` e `high-contrast` (sem `filter` no `html` raiz) e respeito a `reducedMotion="user"`. |
| **PWA & Offline** | `vite-plugin-pwa@^1.3.0` (`injectManifest`) | Service Worker customizado (`src/sw.ts`) com telemetria `BroadcastChannel` e exclusão estrita de cache para headers `Authorization`. |
| **Mídia & Exportação** | HTML5 Canvas nativo, SVG Data URI, CSV UTF-8 BOM, `@media print` | Compressão de imagens no cliente (WebP/JPEG), avatares locais determinísticos sem API externa e relatórios impressos em `16pt`. |

---

## 2. Estrutura de Diretórios

```text
FRONTEND/
├── public/                      # Ícones PWA/maskable, robots.txt e sitemap.xml
├── scripts/
│   ├── test-connections.mjs     # Diagnóstico CLI de variáveis .env e conectividade com Django REST
│   └── test-release.mjs         # Suíte automatizada (node --test) de SEO, PWA, strict TS e contratos
├── src/
│   ├── components/
│   │   ├── ShowcaseProductCard.tsx # Card único reutilizado nas 4 vitrines (public, visitor, wishlist, preview)
│   │   ├── AccessibilityMenu.tsx   # Escala REM, alto contraste, fonte dislexia, espaçamento e TTS
│   │   ├── SalesReportModal.tsx    # Relatório O2O (Desejos x Procuras WhatsApp) para impressão 16pt e CSV
│   │   ├── SystemDiagnostics.tsx   # Teste interativo de rede, storage, PWA, JWT, API Django e mídia
│   │   ├── ActivityLog.tsx         # Linha do tempo de auditoria e lixeira de mídia (30 dias)
│   │   ├── landing/                # Seções da vitrine pública e agenda editorial
│   │   └── dashboard/              # Painéis segmentados: visitor/, trainee/, producer/, adm/, shared/
│   ├── contexts/                # AuthContext, ProductContext, ThemeContext, LanguageContext, SpeechContext, ConsentContext
│   ├── data/                    # Traduções de catálogo e massas isoladas exclusivas para modo treino/offline
│   ├── documents/               # READMEENG.MD (EN-US) e preview.png
│   ├── hooks/                   # Hooks de domínio (useAdmDashboard, useProducerDashboard, useCooperativeDashboardStore)
│   ├── lib/                     # Compressão Canvas, avatares SVG locais, cronômetro de agenda, WhatsApp e CSV
│   ├── pages/                   # Landing.tsx, Login.tsx e roteador RBAC Dashboard.tsx
│   ├── services/                # Cliente HTTP REST unificado (djangoApi.ts, cooperativeStore.ts)
│   ├── sw.ts                    # Service Worker customizado
│   └── types/                   # Contratos TypeScript (ProductItem, O2OIndicatorsResponse, SystemHealthSnapshot, etc.)
├── .env.example                 # Gabarito documentado de variáveis de ambiente
├── tsconfig.json                # Configuração TypeScript estrita
└── vite.config.ts               # Build, chunking, manifesto PWA e proxy /api + /media -> 127.0.0.1:8000
```

---

## 3. Variáveis de Ambiente (`.env.local`)

Copie `.env.example` para `.env.local`:

| Variável | Valor Padrão Recomendado | Descrição Técnica |
| :--- | :--- | :--- |
| `VITE_USE_DJANGO` | `true` | Ativa persistência e RBAC reais contra o servidor Django (`false` habilita modo simulação local offline). Quando `true`, erros de rede nunca injetam mocks no cache. |
| `VITE_DJANGO_API_URL` / `VITE_API_URL` | `/api` | Base URL da API REST. Usar `/api` em desenvolvimento roteia pelo proxy mesma-origem do Vite (`http://127.0.0.1:8000`), evitando CORS e permitindo operação do Service Worker em `http://localhost:3000`. |
| `VITE_GOOGLE_CLIENT_ID` | *(Client ID OAuth2)* | Habilita login direto Google OAuth 2.0 OIDC (`id_token` validado no Django via `/api/auth/google-sync/`). |
| `VITE_ASSOCIATION_WHATSAPP` | *(Opcional, dígitos c/ DDD)* | Contato institucional usado para dúvidas gerais sobre oficinas/agenda comunitária. |

---

## 4. Garantias Técnicas de Acessibilidade e Segurança Cliente

- **Ergonomia Gerontecnológica:** Alvos interativos mínimos de `48px–56px`, *focus traps* (`useFocusTrap`) com tecla `Escape` em todos os modais, suporte a `prefers-reduced-motion`, síntese de voz nativa (`Web Speech API`) e `@media print` com `16pt` e `border-radius: 0 !important` em cabeçalhos de tabela.
- **Segurança & Privacidade no Cliente:** Tokens `SimpleJWT` mantidos em `sessionStorage` (`potengi_django_jwt_v1`), exclusão estrita de requisições com header `Authorization` no cache do Service Worker (`src/sw.ts`), limite cliente de 5 contatos WhatsApp/hora e avatares SVG gerados localmente sem requisições a terceiros.

---

## 5. Setup Local e Scripts Disponíveis

```bash
cd FRONTEND
copy .env.example .env.local
npm install
npm run dev                    # Abre em http://localhost:3000
```

| Comando | Ação Executada |
| :--- | :--- |
| `npm run dev` | Inicia o servidor Vite em `http://localhost:3000` com HMR e proxy para `/api` e `/media`. |
| `npm run lint` | Executa checagem estática estrita TypeScript (`tsc --noEmit` com `strict: true`). |
| `npm run build` | Gera bundle otimizado de produção, `manifest.webmanifest` e Service Worker compilado em `dist/`. |
| `npm run preview` | Serve localmente o pacote de produção compilado em `dist/` na porta `3000`. |
| `npm run clean` | Remove o diretório `dist/` de forma multiplataforma (Windows/Linux/macOS). |
| `npm run test:release` | Executa 3 baterias automatizadas (`node --test`): ativos SEO/PWA, integridade do build sem SDK Firebase legado e contratos arquiteturais/Service Worker. |
| `npm run test:system` | Diagnóstico CLI verificando `.env` e conectividade HTTP com `/api/health/` no Django. |
