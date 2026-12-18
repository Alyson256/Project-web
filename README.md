# Associação Julieta Barros — Plataforma Digital O2O, Vitrine Rosa Mística e Gestão Comunitária (Fullstack)

🌐 **Idioma / Language:** **Português (BR)** | [**English Version (EN)**](Docs/README.en.md)

> **Navegação Rápida de Documentação (PT / EN):**
> - **Monorepo Fullstack:** [Português (Raiz)](README.md) · [English](Docs/README.en.md)
> - **Frontend (React 19 + PWA):** [Português](FRONTEND/README.md) · [English](FRONTEND/src/documents/READMEENG.MD)
> - **Backend (Django 6.1 + DRF + PostgreSQL):** [Português](BACKEND/readme.md) · [English](BACKEND/README.en.md)
> - **Documentação Científica & Técnica (`Docs/`):** [Arquitetura, MER e Fluxos](Docs/ARQUITETURA_E_MODELAGEM.md) · [RBAC, LGPD e Acessibilidade Gerontecnológica](Docs/SEGURANCA_LGPD_E_ACESSIBILIDADE.md) · [Referência Completa da API REST](Docs/API_REFERENCE.md)

---

![Preview da Vitrine Digital — Associação Julieta Barros](FRONTEND/src/documents/img/preview.png)

## 1. Contexto e Propósito Científico-Social

Esta plataforma web **Fullstack** foi projetada e desenvolvida para a **Associação Julieta Barros** e seu **Departamento de Vendas Rosa Mística** (Zona Norte de Natal/RN, Brasil). O sistema operacionaliza o modelo **O2O (*Online-to-Offline*)** para associações comunitárias de artesanato tradicional (cerâmica em barro vermelho, renda de bilro, macramê e trançado em fibras naturais).

Em vez de impor gateways financeiros complexos e taxas de intermediação sobre artesãos, a plataforma atua como **vitrine curada, ferramenta de inclusão digital assistida e canal direto de geração de demanda**: o visitante explora o catálogo, guarda peças em sua **Lista de Desejos** e inicia contato direto com quem produziu via WhatsApp, enquanto o produtor acompanha o engajamento por visitante e por peça sob estrita proteção da **LGPD (Lei nº 13.709/2018)**.

### Pilares de Engenharia do Projeto
1. **Gerontecnologia e Acessibilidade Cognitiva/Motora:** Interface com alvos de toque mínimos de `48px–56px`, alto contraste nativo sem quebra de posicionamento fixo, escala tipográfica dinâmica, fonte para dislexia, sintetizador de voz (Web Speech API), navegação por teclado com *focus trap* e folha de impressão editorial em `16pt` (`@media print`).
2. **Inclusão Digital Segura por Ambientes de Treino (*Sandbox*):** Dois papéis exclusivos de capacitação (`Aprendiz Artesão` e `Aprendiz de Gestão`) permitem que novos membros pratiquem cadastros, edições e curadoria sem risco de alterar dados públicos reais antes da promoção formal.
3. **LGPD *by Design* e RBAC Estrito em 6 Níveis:** Minimização de dados pessoais, divulgação *opt-in* do WhatsApp do produtor, anonimização de visitantes nos relatórios de desejos do produtor (`"João V."`), avatares SVG determinísticos gerados localmente (zero vazamento de IP/nomes para APIs externas) e isolamento de privilégios imposto no servidor Django.
4. **Sustentabilidade Tecnológica e Baixa Manutenção:** Arquitetura desacoplada baseada em padrões abertos e tecnologias consolidadas (**React + TypeScript + Django REST + PostgreSQL**), eliminando *vendor lock-in* e permitindo operação resiliente (inclusive *offline-first* via Service Worker PWA) em organizações comunitárias.

---

## 2. Visão Geral da Arquitetura Fullstack

```mermaid
flowchart LR
  subgraph Client["Camada Cliente (FRONTEND — React 19 + TypeScript + Vite PWA)"]
    UI["Vitrine Pública & Painéis por Papel (6 Níveis)"]
    SW["Service Worker Customizado (sw.ts)\nCache Público + Isolamento de Auth"]
    Ctx["AuthProvider + ProductContext\nEstado Reativo & Lista de Desejos"]
  end

  subgraph Server["Camada Servidor (BACKEND — Python + Django 6.1 + DRF)"]
    Auth["OAuth 2.0 Google (google-auth)\n+ Emissão SimpleJWT (HS256)"]
    API["Views & Serializers REST\nValidação RBAC + Throttling"]
    Media["Motor de Mídia (Pillow)\nConversão Base64/Multipart -> Arquivos"]
  end

  subgraph Data["Persistência Relacional & Arquivos"]
    PG[("PostgreSQL (julieta_db)\nIntegridade Referencial & Contagens ORM")]
    FS[("MEDIA_ROOT (/media/)\nFotos Otimizadas de Peças e Galeria")]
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

## 3. Stack Tecnológica Consolidada

| Camada | Tecnologias Principais | Papel na Arquitetura |
| :--- | :--- | :--- |
| **Frontend SPA & PWA** | React 19, TypeScript 5.8 (`strict: true`), Vite 6, Tailwind CSS v4, React Router v7, Framer Motion, Lucide React, `vite-plugin-pwa` | Interface acessível, *code-splitting* por rota/papel, compressão de fotos via HTML5 Canvas (WebP/JPEG) e operação resiliente offline. |
| **Backend & API REST** | Python 3, Django 6.1.3, Django REST Framework 3.18.3, `django-cors-headers`, `python-dotenv`, `Pillow` 13 | Regras de negócio, fluxo editorial de aprovação de catálogo, validação de mídia (máx. 5 MB), auditoria administrativa e RBAC. |
| **Autenticação & Segurança** | Google OAuth 2.0 (`google-auth`), `djangorestframework-simplejwt` (`PyJWT`), DRF Rate Throttling | Validação criptográfica de ID Tokens Google no servidor e sessão stateless via JWT assinado pelo Django (sem dependência de SDK Firebase). |
| **Banco de Dados** | PostgreSQL (`psycopg2-binary`) + Suporte SQLite em memória para suíte rápida de testes | Persistência relacional normalizada de membros, peças, lista de desejos (`UniqueConstraint`), eventos, avisos, chamados e auditoria. |

---

## 4. Estrutura do Repositório (`branch: fullstack`)

```text
Project-web/
├── BACKEND/                         # Servidor API REST Django + PostgreSQL
│   ├── associacao/                  # App principal de domínio da associação
│   │   ├── migrations/              # Evolução versionada do schema (0001 a 0004)
│   │   ├── admin.py                 # Gestão administrativa interna (Django Admin)
│   │   ├── authentication.py        # Autenticador SimpleJWT + Verificador Google OAuth2
│   │   ├── media_utils.py           # Validação Pillow e persistência de imagens em disco
│   │   ├── models.py                # Modelos relacionais, RBAC de 6 cargos e constraints
│   │   ├── serializers.py           # Contratos JSON (Frontend 1:1 e retrocompatíveis)
│   │   ├── tests.py                 # Suíte automatizada de segurança, RBAC, mídia e desejos
│   │   ├── urls.py                  # Roteamento REST tolerante a barra final
│   │   └── views.py                 # Endpoints de catálogo, membros, desejos, agenda e chamados
│   ├── core/                        # Configurações globais, CORS, SimpleJWT, DRF e URLs raiz
│   ├── .env.example                 # Modelo documentado de variáveis de ambiente do servidor
│   ├── readme.md                    # Documentação do Backend (PT-BR)
│   ├── README.en.md                 # Backend Documentation (EN-US)
│   └── requirements.txt             # Dependências Python pinadas (UTF-8)
├── FRONTEND/                        # Aplicação Cliente SPA/PWA (React + TypeScript + Vite)
│   ├── public/                      # Ativos PWA, ícones maskable, robots.txt e sitemap.xml
│   ├── scripts/                     # Diagnóstico CLI (test-connections) e verificação de release
│   ├── src/
│   │   ├── components/              # Componentes acessíveis, Vitrine e Painéis segmentados
│   │   ├── contexts/                # AuthProvider, ProductContext, Theme, Language, Speech, Consent
│   │   ├── documents/               # READMEENG.MD (EN-US) e preview visual
│   │   ├── hooks/                   # Hooks de domínio (Produtor, Gestão/Admin, Visitante, PWA)
│   │   ├── lib/                     # Compressão Canvas, avatares SVG locais, exportação CSV, WhatsApp
│   │   ├── pages/                   # Landing, Login e roteador interno Dashboard
│   │   ├── services/                # Cliente HTTP unificado (djangoApi, cooperativeStore, OAuth2)
│   │   ├── sw.ts                    # Service Worker customizado com telemetria de conectividade
│   │   └── types/                   # Contratos estritos de dados TypeScript
│   ├── .env.example                 # Modelo documentado de variáveis de ambiente do cliente
│   └── README.md                    # Documentação do Frontend (PT-BR)
├── Docs/                            # Documentação científica, arquitetural e referência de API
│   ├── README.en.md                 # Fullstack Monorepo Overview (EN-US)
│   ├── ARQUITETURA_E_MODELAGEM.md   # Diagramas C4/Fluxo, MER, Dicionário de Dados e Máquina de Estados
│   ├── SEGURANCA_LGPD_E_ACESSIBILIDADE.md # Matriz RBAC, Privacidade LGPD e Engenharia de Acessibilidade
│   └── API_REFERENCE.md             # Especificação detalhada de todos os endpoints REST
├── start.bat                        # Inicializador rápido Windows (aplica migrations + sobe Backend e Frontend)
├── license.md                       # Licença MIT
└── README.md                        # Este documento (Visão Geral Fullstack PT-BR)
```

---

## 5. Principais Fluxos Funcionais do Ecossistema

1. **Vitrine Pública Rosa Mística & Agenda Comunitária (`/`):** Exibição apenas de peças aprovadas (`status = "publicado"`), busca/filtro por técnica, ordenação por preço, agenda de cursos/oficinas, história do ateliê e galeria comunitária.
2. **Lista de Desejos Visitante ↔ Produtor:**
   - **Visitante:** pode guardar/remover peças desejadas tanto na Vitrine Pública quanto na aba dedicada **Minha Lista de Desejos** do seu painel, com unicidade garantida no banco (`UniqueConstraint(visitante, produto)`).
   - **Produtor:** visualiza o total de desejos recebidos em cada peça e um quadro **Desejos por Visitante nas Suas Peças** informando quantas peças suas cada visitante salvou, com identificação anonimizada pela LGPD (ex.: `"João V."`, sem expor e-mail ou telefone).
3. **Contato Direto O2O via WhatsApp:** Exige autenticação para proteção dos artesãos, respeita limite anti-spam de 5 contatos/hora no cliente, registra a procura (`contatos_recebidos`) para relatórios da associação e só expõe o número quando o produtor marcou autorização expressa e disponibilidade ativa.
4. **Fluxo Editorial de Curadoria:** Peças cadastradas por produtores entram como `em_revisao` (travando edições concorrentes); a equipe de Gestão pode **Aprovar** (`publicado`) ou **Solicitar Ajuste** (`ajuste_solicitado` com feedback descritivo, retornando para `em_revisao` após correção).
5. **Governança de Equipe, Treinamento e Auditoria:** Convite de visitantes para trilhas de `Aprendiz Artesão` (3 etapas) ou `Aprendiz de Gestão` (4 tarefas), promoção com janela de reversão (*rollback*), chamados internos (com anonimização do Administrador Técnico como `"Suporte técnico"`), lixeira de mídia e trilha de auditoria (`LogAuditoria`).

---

## 6. Como Executar o Projeto Completo Localmente

### Pré-requisitos
- **Python 3.12+** e **PostgreSQL 15+** (banco `julieta_db` criado localmente)
- **Node.js 18+** e **npm**

### Passo 1 — Configurar o Backend (`BACKEND/`)
```bash
cd BACKEND
python -m venv venv
# No Windows:
venv\Scripts\activate
# No Linux/macOS:
# source venv/bin/activate

pip install -r requirements.txt
copy .env.example .env   # Ajuste DB_PASSWORD e SECRET_KEY conforme seu PostgreSQL local
python manage.py migrate
python manage.py runserver
```
O servidor Django responderá em `http://127.0.0.1:8000` (API em `/api/` e Admin em `/admin/`).

### Passo 2 — Configurar o Frontend (`FRONTEND/`)
```bash
cd FRONTEND
copy .env.example .env.local
npm install
npm run dev
```
Acesse `http://localhost:3000`. Em modo de desenvolvimento, o Vite já possui proxy automático para `/api` e `/media` apontando para `http://127.0.0.1:8000`.

### Atalho no Windows (`start.bat`)
Após criar o `venv`, instalar as dependências e configurar os arquivos `.env`, basta executar `start.bat` na raiz: ele aplica automaticamente `python manage.py migrate --noinput` e abre os terminais do Backend Django e do Frontend Vite simultaneamente.

---

## 7. Verificação de Qualidade e Testes Automatizados

```bash
# 1. Suíte automatizada do Backend (RBAC, OAuth2/JWT, ciclo editorial, mídia, LGPD e Lista de Desejos)
cd BACKEND
python manage.py test associacao --verbosity 2

# 2. Verificação estrita de tipos TypeScript (strict: true), Build PWA e Testes de Release
cd ../FRONTEND
npm run lint
npm run build
npm run test:release
npm run test:system
```

---

## 8. Licença

Distribuído sob a **Licença MIT**. Consulte o arquivo [license.md](license.md) para mais detalhes.
