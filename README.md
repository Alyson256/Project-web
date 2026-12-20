# Associação Julieta Barros — Plataforma Digital O2O, Vitrine Rosa Mística e Gestão Comunitária

🌐 **Idioma / Language:** **Português (BR)** | [**English Version (EN)**](Docs/README.en.md)

> **Documentação do Ecossistema:**
> - **Operação por Camada (Setup, Versões e `.env`):** [Frontend PWA (PT)](FRONTEND/README.md) · [Frontend (EN)](FRONTEND/src/documents/READMEENG.MD) · [Backend Django REST (PT)](BACKEND/readme.md) · [Backend (EN)](BACKEND/README.en.md)
> - **Especificações Científicas (`Docs/`):** [Arquitetura, ADRs, MER e Fluxos](Docs/ARQUITETURA_E_MODELAGEM.md) · [RBAC, LGPD, Gerontecnologia e Matriz de Validação](Docs/SEGURANCA_LGPD_E_ACESSIBILIDADE.md) · [Referência Completa da API REST](Docs/API_REFERENCE.md)

![Preview da Vitrine Digital — Associação Julieta Barros](FRONTEND/src/documents/img/preview.png)

---

## 1. Contexto Científico-Social e Enquadramento Extensionista

Associações comunitárias de artesanato tradicional enfrentam simultaneamente barreiras de letramento digital associadas ao envelhecimento, invisibilidade em canais digitais e taxas de intermediação incompatíveis com a produção autoral em pequena escala. Para responder a esse problema real sem descaracterizar a relação humana do ofício artesanal, este projeto implementa uma plataforma **Fullstack O2O (*Online-to-Offline*)**: a vitrine digital organiza a curadoria coletiva, capta o interesse do público via **Lista de Desejos** e conecta o visitante diretamente a quem produziu pelo WhatsApp, preservando 100% da renda na comunidade.

- **Vínculo Extensionista:** Atividade de Extensão Universitária em Computação e Tecnologia (**Faculdade Gran**), integrando pesquisa aplicada (*Design Science Research*) e impacto social territorial.
- **Parceiro Comunitário:** **Associação Julieta Barros** e **Departamento de Vendas Rosa Mística** (Natal/RN, Brasil — cerâmica em barro, renda de bilro, macramê e fibras naturais).
- **Objetivos de Desenvolvimento Sustentável (Agenda 2030 / ONU):** **ODS 8** (*Trabalho Decente e Crescimento Econômico*), **ODS 10** (*Redução das Desigualdades*) e **ODS 11** (*Salvaguarda do Patrimônio Cultural*).

---

## 2. Diferenciais Arquiteturais e Sociais

- **Gerontecnologia e Acessibilidade (WCAG 2.1 AA):** Alvos táteis mínimos de `48px–56px`, Alto Contraste nativo sem `filter` no elemento raiz, escala tipográfica em `rem`, fonte opcional para dislexia, leitura por voz (*Web Speech API*) e relatórios impressos em `16pt` (`@media print`).
- ***Sandboxes* de Inclusão Digital Assistida:** Dois ambientes isolados de prática (`Aprendiz Artesão` e `Aprendiz de Gestão`) permitem que novos integrantes treinem cadastros e curadoria sem risco ao catálogo público.
- **Modelo O2O sem Taxas de Intermediação:** Vitrine editorial unificada (`ShowcaseProductCard`), agenda comunitária com expiração automática e canal direto via WhatsApp *opt-in* entre visitante e artesã(o).
- **LGPD *by Design* e RBAC Estrito em 6 Níveis:** Autenticação Google OAuth 2.0 validada no servidor + `SimpleJWT` (`10/10` testes automatizados de segurança), anonimização de visitantes (`"João V."`), avatares SVG locais e isolamento de cache autenticado no *Service Worker* PWA (`3/3` testes de release).
- **Analytics SQL de Custo Zero:** *Views* relacionais no PostgreSQL/Supabase (`0005_indicadores_o2o_views.py` e [`BACKEND/sql/`](BACKEND/sql/supabase_o2o_hardening_and_views.sql)) cruzando **Lista de Desejos × Procuras no WhatsApp** por técnica e por peça (`GET /api/analytics/o2o/`), sem inflar linhas em cotas gratuitas.

---

## 3. Visão Geral da Arquitetura

```mermaid
flowchart LR
  Client["Frontend SPA/PWA\nReact 19 · TypeScript Strict · Tailwind v4"]
  API["Backend API REST\nDjango 6.1 · DRF · OAuth2 + SimpleJWT"]
  DB[("PostgreSQL / Supabase\nRLS + Views Analíticas O2O")]
  Media[("Armazenamento /media/\nImagens Verificadas (Pillow)")]

  Client <-->|"JSON REST + Bearer JWT"| API
  API --> DB
  API --> Media
```

> **Modelagem, ADRs e Contratos Completos:** Para consultar o **Modelo Entidade-Relacionamento (MER)**, as máquinas de estados editoriais e os fluxos de sequência, acesse [**`Docs/ARQUITETURA_E_MODELAGEM.md`**](Docs/ARQUITETURA_E_MODELAGEM.md). A matriz RBAC/LGPD e a tabela de evidências de validação encontram-se em [`Docs/SEGURANCA_LGPD_E_ACESSIBILIDADE.md`](Docs/SEGURANCA_LGPD_E_ACESSIBILIDADE.md), os endpoints em [`Docs/API_REFERENCE.md`](Docs/API_REFERENCE.md) e as versões fixadas/variáveis `.env` em [`BACKEND/readme.md`](BACKEND/readme.md) e [`FRONTEND/README.md`](FRONTEND/README.md).

---

## 4. Reprodutibilidade (Execução Local Rápida)

**Pré-requisitos:** `Python 3.12+`, `Node.js 18+` e `PostgreSQL 15+` (local ou via `DATABASE_URL` com `sslmode=require` no Supabase).

```bash
# 1. Backend (http://127.0.0.1:8000 — detalhes de .env em BACKEND/readme.md)
cd BACKEND
python -m venv venv
venv\Scripts\activate          # Linux/macOS: source venv/bin/activate
pip install -r requirements.txt
copy .env.example .env         # Configure SECRET_KEY e DATABASE_URL (ou DB_*)
python manage.py migrate
python manage.py runserver

# 2. Frontend em novo terminal (http://localhost:3000 — proxy automático para /api e /media)
cd FRONTEND
copy .env.example .env.local
npm install
npm run dev
```

*(No Windows, após configurar `venv`, `node_modules` e `.env`, o atalho [`start.bat`](start.bat) aplica as migrações e inicia ambos os servidores automaticamente).*

```bash
# 3. Suítes Automatizadas de Testes (USE_SQLITE_FOR_TESTS=1 permite rodar sem rede externa)
cd BACKEND && USE_SQLITE_FOR_TESTS=1 python manage.py test associacao --verbosity 2
cd ../FRONTEND && npm run lint && npm run build && npm run test:release
```

---

## 5. Governança Comunitária, Ética e Licenciamento

- **Soberania de Dados e Continuidade (*Handover*):** Todos os registros operacionais pertencem à **Associação Julieta Barros**, com exportação autônoma pela gestão em **CSV (UTF-8)** e **PDF (`16pt`)**, banco **PostgreSQL** padrão compatível com `pg_dump` e scripts SQL idempotentes ([`BACKEND/sql/supabase_o2o_hardening_and_views.sql`](BACKEND/sql/supabase_o2o_hardening_and_views.sql)), sem *vendor lock-in*. Na transição entre turmas extensionistas ou voluntários, basta reproduzir os `.env.example`, validar as suítes de testes da Seção 4 e rotacionar `SECRET_KEY` e credenciais de banco vinculadas à conta institucional da associação.
- **Separação Explícita de Licença ([`license.md`](license.md)):** O **código-fonte e a documentação de engenharia** são disponibilizados sob a **Licença MIT**. Em contrapartida, **fotografias, marcas identitárias (*Associação Julieta Barros* e *Rosa Mística*), relatos históricos, textos curatoriais e obras artesanais** **não** integram a licença MIT, permanecendo sob titularidade moral, cultural e autoral exclusiva das artesãs e da associação (vedados uso comercial e treinamento de IA sem autorização expressa).

---

## 6. Como Citar este Trabalho

Este repositório possui metadados oficiais em [`CITATION.cff`](CITATION.cff), habilitando o botão nativo **"Cite this repository"** na barra lateral do GitHub (APA e BibTeX).

> **ABNT (NBR 6023):** ARAÚJO, Alyson. **Associação Julieta Barros — Plataforma Digital O2O, Vitrine Rosa Mística e Gestão Comunitária**. Versão 1.0.6. Repositório GitHub, 2026. Disponível em: https://github.com/Alyson256/Project-web. Acesso em: 20 dez. 2026.

```bibtex
@software{araujo2026julietabarros,
  author       = {Ara{\'u}jo, Alyson},
  title        = {{Associa{\c{c}}{\~a}o Julieta Barros --- Plataforma Digital O2O, Vitrine Rosa M{\'i}stica e Gest{\~a}o Comunit{\'a}ria}},
  version      = {1.0.6},
  year         = {2026},
  month        = dec,
  publisher    = {GitHub},
  url          = {https://github.com/Alyson256/Project-web},
  note         = {Atividade de Extens{\~a}o Universit{\'a}ria em Computa{\c{c}}{\~a}o e Tecnologia (Faculdade Gran) junto {\`a} Associa{\c{c}}{\~a}o Julieta Barros, Natal/RN, Brasil}
}
```
