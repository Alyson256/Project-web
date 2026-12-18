# Associação Julieta Barros — Vitrine Digital e Gestão Comunitária (Frontend SPA/PWA)

🌐 **Idioma / Language:** **Português (BR)** | [**English Version (EN)**](src/documents/READMEENG.MD)

> **Links do Ecossistema:** [Visão Geral Fullstack (PT)](../README.md) · [Fullstack Overview (EN)](../Docs/README.en.md) · [Backend (PT)](../BACKEND/readme.md) · [Backend (EN)](../BACKEND/README.en.md) · [Documentação Científica & Arquitetura (`Docs/`)](../Docs/ARQUITETURA_E_MODELAGEM.md)

Aplicação web moderna (**SPA e PWA *offline-capable***) desenvolvida em **React 19 + TypeScript (`strict: true`) + Vite 6 + Tailwind CSS v4** para a **Associação Julieta Barros** e o **Departamento de Vendas Rosa Mística** (Zona Norte de Natal/RN, Brasil).

Concebida sob o modelo **O2O (*Online-to-Offline*)** para associações comunitárias de artesanato, a interface prioriza **acessibilidade gerontecnológica (para pessoas idosas)**, **inclusão digital assistida por ambientes de treino** e **conformidade estrita com a LGPD (Lei nº 13.709/2018)**.

![Preview da Vitrine Digital](src/documents/img/preview.png)

---

## Sumário

- [Visão Geral](#visão-geral)
- [Tecnologias Utilizadas](#tecnologias-utilizadas)
- [Experiências Segmentadas por Papel (6 Níveis RBAC)](#experiências-segmentadas-por-papel-6-níveis-rbac)
- [Arquitetura, Segurança e Conformidade LGPD](#arquitetura-segurança-e-conformidade-lgpd)
- [Acessibilidade Gerontecnológica e Usabilidade](#acessibilidade-gerontecnológica-e-usabilidade)
- [Uso de Inteligência Artificial e Sustentabilidade](#uso-de-inteligência-artificial-e-sustentabilidade)
- [Etapas do Projeto](#etapas-do-projeto)
- [Como Executar Localmente](#como-executar-localmente)
- [Scripts Disponíveis](#scripts-disponíveis)

---

## Visão Geral

A camada de Frontend oferece uma vitrine pública responsiva para valorização de peças artesanais, divulgação de cursos e oficinas comunitárias, **Lista de Desejos interativa entre Visitantes e Produtores** e painéis administrativos adaptados ao grau de letramento digital de cada perfil. A negociação financeira ocorre presencialmente ou via contato direto pelo WhatsApp do artesão, eliminando taxas de intermediação e reduzindo a superfície de exposição de dados pessoais.

---

## Tecnologias Utilizadas

- **Núcleo UI & Roteamento:** React 19, TypeScript 5.8 (`strict: true`, `noFallthroughCasesInSwitch: true`), React Router v7 (*lazy loading* por rota e por subpainel).
- **Estilização & Movimento:** Tailwind CSS v4 (variantes customizadas `dark` e `high-contrast`), Lucide React, Framer Motion (respeitando `MotionConfig reducedMotion="user"`).
- **PWA & Resiliência Offline:** `vite-plugin-pwa` com Service Worker customizado (`src/sw.ts` em modo `injectManifest`), `BroadcastChannel` de conectividade em tempo real e isolamento de cache para requisições autenticadas.
- **Mídia & Visualização:** Compressão adaptativa de fotos no cliente via HTML5 Canvas (WebP/JPEG com orçamento de memória), geração local de avatares SVG determinísticos por iniciais, exportação CSV com BOM UTF-8 e Recharts.
- **Integração Backend:** Cliente HTTP REST unificado (`src/services/djangoApi.ts`) integrado ao **Django REST Framework + PostgreSQL**, autenticação **Google OAuth 2.0 (OIDC ID Token) + SimpleJWT** (zero dependência de SDK Firebase no bundle).

---

## Experiências Segmentadas por Papel (6 Níveis RBAC)

1. **Visitante (`visitante`):** Explora a Vitrine Rosa Mística, guarda e gerencia peças favoritas na aba **Minha Lista de Desejos**, consulta Agenda, História e Avisos, e inicia conversa direta via WhatsApp com quem produziu.
2. **Aprendiz Artesão (`aprendiz`):** Ambiente isolado de prática (*sandbox*) com tour guiado passo a passo, checklist de 3 etapas e limite seguro de até 5 peças de treino (nunca expostas na vitrine pública).
3. **Aprendiz de Gestão (`aprendiz_gestor`):** Painel simulado com 4 tarefas práticas de liderança (edição de textos, envio de fotos, vídeo institucional e aprovação simulada de peças).
4. **Equipe de Produção (`produtor`):** Cadastro guiado de peças em 4 passos (`ProductRegistrationWizard`), controle rápido de estoque, visualização da **quantidade de desejos recebidos por peça** e do quadro **Desejos por Visitante nas Suas Peças** (anonimizado pela LGPD), além de controle *opt-in* e pausa instantânea do seu WhatsApp.
5. **Equipe de Gestão (`gestor`):** Aprovação ou pedido de ajuste no catálogo Rosa Mística, convite e promoção de aprendizes (com janela de reversão/*rollback*), gestão de textos/galeria/vídeo, agenda comunitária e relatório editorial impresso/PDF e CSV de contatos recebidos (`SalesReportModal`).
6. **Administrador Técnico (`adm`):** Triagem de chamados técnicos (com respostas anonimizadas como `"Suporte técnico"`), lixeira de mídia protegida por 30 dias, diagnóstico de conectividade em tempo real (`SystemDiagnostics`) e auditoria completa de ações (`ActivityLog`).

---

## Arquitetura, Segurança e Conformidade LGPD

- **Desacoplamento Limpo + Proxy Dev:** Comunicação estritamente via JSON REST sobre HTTP (`VITE_DJANGO_API_URL` / `VITE_API_URL`), com proxy nativo para `/api` e `/media` em `vite.config.ts` e fallback local resiliente para desenvolvimento desacoplado (`VITE_USE_DJANGO=false`).
- **Isolamento de Cache Autenticado:** O Service Worker (`src/sw.ts`) nunca armazena no cache público requisições que contenham cabeçalho `Authorization`, prevenindo vazamento de visões internas em dispositivos compartilhados.
- **Privacidade *by Design* (LGPD):**
  - Central de consentimento granular (`CookieConsentCenter` / `ConsentContext`) antes de persistir preferências de vitrine.
  - Avatares de iniciais gerados localmente em SVG (`getArtistPhoto`), sem enviar nomes ou endereços IP a serviços externos de terceiros.
  - Limite anti-abuso de 5 contatos/hora com vendedores no cliente + *Rate Throttling* no servidor Django.
  - Relatório de Lista de Desejos para o produtor exibe apenas primeiro nome e inicial do sobrenome do visitante (`"João V."`), preservando sigilo de e-mail e telefone.

---

## Acessibilidade Gerontecnológica e Usabilidade

- **Modos Visuais:** Tema Claro, Tema Escuro e **Alto Contraste** dedicado (sem `filter` no `html` raiz, preservando `position: fixed` em barras e modais).
- **Tipografia Adaptativa:** 4 escalas de tamanho baseadas em `rem`, opção de fonte amigável para dislexia e espaçamento ampliado entre letras para leitura confortável por idosos.
- **Assistência Auditiva:** Leitura em voz alta integrada com a **Web Speech API** (`SpeechContext`).
- **Ergonomia Motora e Teclado:** Botões principais com altura mínima de `48px–56px`, *focus traps* (`useFocusTrap`) em todos os diálogos modais, anúncios `aria-live` e folha de estilo `@media print` editorial limpa em `16pt` (sem bordas arredondadas vazando em tabelas impressas).

---

## Uso de Inteligência Artificial e Sustentabilidade

- **Apoio de Inteligência Artificial:** Ferramentas de IA apoiaram a prototipagem rápida de fluxos acessíveis para a terceira idade, revisão preventiva de dívidas técnicas, modelagem de estados O2O e cobertura de testes automatizados.
- **Mitigação de Risco de Ausência de Manutenção:** A remoção de SDKs proprietários pesados (redução de ~144 KiB no precache PWA ao eliminar o bundle legado do Firebase) e a adoção de padrões abertos (**React + Django + PostgreSQL**) garantem baixo custo operacional, backups triviais e facilidade para futuros voluntários ou pesquisadores manterem o sistema por muitos anos.

---

## Etapas do Projeto

### Etapa 1: Interface do Usuário, Acessibilidade e PWA (Concluída)
- [x] Identidade visual acolhedora e fluxo *Mobile-First*.
- [x] Vitrine responsiva Rosa Mística com busca, filtros por técnica e status dinâmico.
- [x] Modais de contato direto via WhatsApp com trava de segurança e limite por hora.
- [x] Painéis segmentados para os 6 níveis de acesso (incluindo *sandboxes* de treino).
- [x] Suíte completa de acessibilidade (alto contraste, escala de fonte, dislexia, leitura por voz e impressão editorial `16pt`).
- [x] Modo PWA com Service Worker customizado e indicador de conectividade em tempo real.

### Etapa 2: Integração Fullstack com Backend Django e PostgreSQL (Concluída)
- [x] API REST em Python/Django 6.1 + DRF integrada ao cliente unificado `djangoApi.ts`.
- [x] Persistência relacional no PostgreSQL (`PerfilMembro`, `Produto`, `DesejoVisitante`, `Evento`, `Aviso`, `Chamado`, `SecaoCooperativa`, `LogAuditoria`).
- [x] Autenticação Google OAuth 2.0 validada no servidor via `google-auth` + sessão `SimpleJWT`.
- [x] Fluxo completo da **Lista de Desejos** (Visitante salva peças; Produtor visualiza desejos por peça e quantidade de desejos por visitante sob anonimização LGPD).
- [x] Motor de mídia com compressão Canvas no cliente e validação/persistência `Pillow` em arquivos reais no servidor.
- [x] Suítes automatizadas de testes aprovadas no Backend (`manage.py test`) e no Frontend (`tsc --strict` + `test:release`).

### Etapa 3: Implantação em Produção e Observabilidade Contínua (Próximo Passo)
- [ ] Deploy em infraestrutura cloud com PostgreSQL gerenciado e Object Storage (S3/Cloudflare R2) para `/media/`.
- [ ] Automação de backups periódicos e pipeline CI/CD (GitHub Actions).

---

## Como Executar Localmente

### Pré-requisitos
- **Node.js 18+** e **npm**
- *(Opcional para operação Fullstack completa)* Servidor Django rodando em `http://127.0.0.1:8000` — consulte [../BACKEND/readme.md](../BACKEND/readme.md).

### Procedimento
```bash
cd FRONTEND
copy .env.example .env.local
npm install
npm run dev
```
Acesse `http://localhost:3000`. Para rodar em modo puramente isolado (sem servidor Django ativo), defina `VITE_USE_DJANGO=false` no `.env.local`.

---

## Scripts Disponíveis

- `npm run dev`: Inicia o servidor Vite em `http://localhost:3000` com HMR e proxy automático para `/api` e `/media`.
- `npm run build`: Compila o bundle otimizado de produção e gera o manifesto + Service Worker PWA em `dist/`.
- `npm run preview`: Serve localmente o build de produção gerado em `dist/`.
- `npm run lint`: Executa verificação estrita de tipos TypeScript (`tsc --noEmit` com `strict: true`).
- `npm run clean`: Remove o diretório `dist/` de forma multiplataforma (Windows/Linux/macOS).
- `npm run test:release`: Valida ativos obrigatórios de SEO/PWA, manifesto, ausência de SDKs legados e blindagem do Service Worker.
- `npm run test:system`: Executa diagnóstico CLI de variáveis de ambiente e conectividade com a API Django REST.
