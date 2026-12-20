# Governança RBAC, Privacidade LGPD *by Design* e Engenharia de Acessibilidade Gerontecnológica

> **Navegação:** [README Raiz (PT)](../README.md) · [Root README (EN)](README.en.md) · [Arquitetura e Modelagem](ARQUITETURA_E_MODELAGEM.md) · [Referência da API REST](API_REFERENCE.md)

Este documento sistematiza os mecanismos de **segurança de controle de acesso**, **proteção de dados pessoais (LGPD — Lei nº 13.709/2018)** e **acessibilidade centrada na pessoa idosa (Gerontecnologia)** implementados na plataforma da **Associação Julieta Barros**.

---

## 1. Matriz de Controle de Acesso Baseado em Papéis (RBAC de 6 Níveis)

O sistema adota o princípio do **menor privilégio (*Least Privilege*)**: toda nova conta autenticada via Google OAuth 2.0 inicia automaticamente como **`VISITANTE`**, só ascendendo a trilhas de capacitação ou operação interna mediante ação explícita da Gestão ou Administração auditada em banco.

| Capacidade / Recurso | 1. Visitante (`visitante`) | 2. Aprendiz Artesão (`aprendiz`) | 3. Aprendiz Gestão (`aprendiz_gestor`) | 4. Produtor (`produtor`) | 5. Gestor (`gestor`) | 6. Admin Técnico (`adm`) |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| Navegar Vitrine Pública, Agenda, História e Avisos | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Salvar/Remover peças na **Lista de Desejos** (`/api/wishlist/`) | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Iniciar contato WhatsApp com produtor disponível | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Praticar cadastro em *sandbox* isolado (até 5 peças de treino) | ❌ | ✅ | ❌ | ❌ | ❌ | ❌ |
| Praticar 4 tarefas simuladas de gestão em *sandbox* | ❌ | ❌ | ✅ | ❌ | ❌ | ❌ |
| Cadastrar/editar/excluir peças reais próprias (fora de revisão) | ❌ | ❌ | ❌ | ✅ | ✅* | ✅* |
| Configurar próprio WhatsApp *opt-in* e pausa de atendimento | ❌ | ❌ | ❌ | ✅ | ✅ | ✅ |
| Ver contagem de desejos por visitante nas próprias peças | ❌ | ❌ | ❌ | ✅ | ✅ | ✅ |
| Aprovar peças ou solicitar ajustes no catálogo Rosa Mística | ❌ | ❌ | Simulado | ❌ | ✅ | ✅ |
| Convidar aprendizes, promover a Produtor/Gestor e reverter | ❌ | ❌ | ❌ | ❌ | ✅ | ✅ |
| Editar história, galeria, vídeo, agenda e gerar relatórios CSV/PDF | ❌ | ❌ | Simulado | ❌ | ✅ | ✅ |
| Responder dúvidas operacionais de produtores | ❌ | ❌ | ❌ | ❌ | ✅ | ✅ |
| Promover ou alterar contas de **Administrador Técnico** | ❌ | ❌ | ❌ | ❌ | ❌ **(Bloqueado 403)** | ✅ |
| Triar chamados técnicos (anonimizado como `"Suporte técnico"`) e lixeira | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ |

### Travas de Segurança Impostas no Servidor (`BACKEND/associacao/views.py`)
1. **Isolamento Horizontal de Propriedade:** Um `PRODUTOR` só pode editar ou excluir registros `Produto` cujo `produtor_id` pertença ao seu próprio `PerfilMembro`, e somente quando `status != "em_revisao"`. No resumo de desejos (`/api/producer/wishlist-summary/`), um `PRODUTOR` recebe estritamente os desejos vinculados às suas próprias peças.
2. **Prevenção de Escalonamento Vertical:** A rota `PATCH /api/cooperative/members/<id>/role/` rejeita com `HTTP 403 Forbidden`:
   - Qualquer tentativa de alterar o próprio cargo (`target_perfil.pk == actor.pk`);
   - Qualquer tentativa de um `GESTOR` atribuir o cargo `ADMIN` ou modificar/rebaixar um `ADMIN` existente.
3. **Bloqueio de Simulação em Produção:** Tokens de depuração `dev_*` (usados pelo `DevRoleSwitcher` local) são recusados tanto pelo `CooperativeJWTAuthentication` quanto pelo `google_sync_view` sempre que `DEBUG = False`, e `handleRoleSwitch` no cliente também exige `import.meta.env.DEV`.

---

## 2. Conformidade LGPD *by Design* (Lei nº 13.709/2018)

| Princípio LGPD (Art. 6º) | Implementação Técnica Concreta no Projeto |
| :--- | :--- |
| **Minimização / Necessidade** | Não há coleta de CPF, endereço residencial, dados bancários ou rastreadores publicitários de visitantes. Apenas nome básico e e-mail verificado do OAuth2 são utilizados para autenticação. |
| **Consentimento Explícito (*Opt-in*)** | 1. O número de WhatsApp do artesão **nunca é exposto** pela API (`sellerWhatsapp: null`, `sellerAvailable: false`) a menos que `whatsapp_autorizado = True`, `receber_contatos_agora = True` e a conta esteja ativa.<br>2. Preferências locais de busca/filtro na vitrine só são gravadas no navegador mediante consentimento ativo no `CookieConsentCenter` (`ConsentContext`). |
| **Anonimização / Pseudonimização** | 1. Ao informar ao produtor quantos desejos cada visitante colocou em suas peças (`_anonymize_visitor_label`), o backend exibe apenas o primeiro nome e a inicial do sobrenome (ex.: `"Clara R."`), omitindo e-mail, UID Google e telefone.<br>2. Intervenções de `ADMIN` em chamados e logs saem sob o pseudônimo funcional `"Suporte técnico"`.<br>3. No diagnóstico de sistema (`SystemDiagnostics.tsx`), e-mails exibidos na tela e copiados para relatórios são mascarados (`ma***@as***.org`). |
| **Eliminação de Vazamento a Terceiros** | Substituição de serviços externos de avatar (como DiceBear) por geração determinística local em SVG (`getArtistPhoto` via Data URI `image/svg+xml`), evitando envio de nomes de artesãos/visitantes e endereços IP para servidores externos. |
| **Segurança e Prevenção** | Isolamento de cache no Service Worker (`!request.headers.has('authorization')`), omissão de mensagens técnicas de exceção no `ErrorBoundary` em produção, limitação de 5 contatos WhatsApp/hora no cliente e *Rate Throttling* global no DRF (`120/min` anônimo, `300/min` autenticado). |
| **autodeterminação Informativa** | O produtor possui botão de **exclusão imediata** do seu número de WhatsApp e encerramento instantâneo de recebimento de contatos (`handleDeleteContactInfo`), refletido imediatamente na API pública. |

---

## 3. Engenharia de Acessibilidade e Gerontecnologia

O público interno da associação inclui artesãs e artesãos idosos ou em processo de letramento digital. As decisões de Interação Humano-Computador (IHC) foram implementadas diretamente na arquitetura de componentes:

### 3.1 Ergonomia Visual e Perceptiva
- **Três Modos de Contraste:** Tema Claro (`#FDFBF7` sobre tons terrosos suaves para reduzir ofuscamento), Tema Escuro e **Modo de Alto Contraste** (`html.high-contrast` com fundo preto/branco puro e contornos de foco em amarelo `#eab308` de `6px`). O Alto Contraste foi construído via seletores CSS sem aplicar `filter: contrast()` no elemento raiz, garantindo que menus fixos e modais (`position: fixed`) jamais percam ancoragem na viewport.
- **Escala Tipográfica e Dislexia:** Quatro níveis de escala global em `rem` (`text-small` a `text-xlarge`, com curva responsiva segura para telas `< 640px`), alternância para famílias tipográficas amigáveis à dislexia (`Lexend` / `Comic Sans MS`) e espaçamento ampliado entre caracteres (`tracking-wide` / `tracking-widest`), mantendo cabeçalhos de navegação estáveis.

### 3.2 Ergonomia Motora e Cognitiva
- **Alvos de Toque Ampliados (Lei de Fitts):** Botões primários, filtros, ações de estoque (`−` / `+`) e controles da Lista de Desejos respeitam altura mínima de `48px` a `56px` (`min-h-[48px]` / `min-h-[56px]`), mitigando erros de toque causados por tremores finos ou baixa acuidade visual.
- **Redução de Carga Cognitiva (*Wizard* & *Sandboxes*):** O cadastro de peças evita formulários longos intimidadores ao dividir o fluxo em **4 passos sequenciais** (`Foto` → `Nome e Técnica` → `Descrição` → `Estoque e Preço`), enquanto os papéis `Aprendiz` oferecem aprendizado prático livre de medo de errar.
- **Respeito a Movimento Reduzido:** Suporte simultâneo via CSS (`@media (prefers-reduced-motion: reduce)`) e `MotionConfig reducedMotion="user"` no Framer Motion.

### 3.3 Assistência Auditiva, Teclado e Impressão Editorial Física
- **Leitura em Voz Alta (TTS):** Integração nativa com a `Web Speech API` (`SpeechContext`) com barra flutuante de controle para ouvir conteúdos textuais em português ou inglês.
- **Navegação por Teclado:** Contorno `:focus-visible` de `4px` de alta visibilidade, *focus trap* (`useFocusTrap`) com fechamento por `Escape` em todos os modais e atributos ARIA semânticos (`role="dialog"`, `aria-modal`, `aria-pressed`, `aria-live`).
- **Acabamento Editorial para Papel (`@media print`):** Como reuniões presenciais da associação e da comunidade frequentemente dependem de relatórios impressos em papel, a folha `@media print` (`index.css` e `SalesReportModal.tsx`) força corpo tipográfico ampliado (`16pt`), oculta controles interativos, evita quebra de linhas de tabela entre páginas (`break-inside: avoid`), repete cabeçalhos (`table-header-group`) e zera `border-radius: 0 !important` em tabelas e `thead` para acabamento editorial limpo.

---

## 4. Hardening de Banco em Nuvem (Supabase/PostgreSQL) e Matriz de Validação

Quando hospedado em PostgreSQL gerenciado (Supabase), o script idempotente [`BACKEND/sql/supabase_o2o_hardening_and_views.sql`](../BACKEND/sql/supabase_o2o_hardening_and_views.sql) revoga privilégios diretos das roles públicas PostgREST (`anon` e `authenticated`) sobre o schema `public` e ativa **Row Level Security (RLS)** em todas as tabelas geridas pelo Django, garantindo que nenhuma tabela (`auth_user`, `django_session`, `associacao_*`) fique exposta fora do controle RBAC da API Django.

| Dimensão Validada | Critério Técnico / Normativo | Evidência Verificável no Repositório |
| :--- | :--- | :--- |
| **Segurança, RBAC e LGPD** | Isolamento de 6 perfis, anti-escalonamento (`403`), anonimização `"João V."`, WhatsApp *opt-in* e RLS PostgreSQL. | `10/10` testes automatizados em [`BACKEND/associacao/tests.py`](../BACKEND/associacao/tests.py) + [`BACKEND/sql/supabase_o2o_hardening_and_views.sql`](../BACKEND/sql/supabase_o2o_hardening_and_views.sql). |
| **Tipagem Estrita, Build e PWA** | `TypeScript strict: true`, remoção de SDKs legados e exclusão de requisições `Authorization` do cache offline. | `0` erros em `npm run lint` + `3/3` verificações em [`FRONTEND/scripts/test-release.mjs`](../FRONTEND/scripts/test-release.mjs) e [`FRONTEND/src/sw.ts`](../FRONTEND/src/sw.ts). |
| **Acessibilidade (WCAG 2.1 AA)** | Alvos `48px–56px`, Alto Contraste sem `filter` raiz, escala `rem`, dislexia, síntese de voz e impressão `16pt`. | [`AccessibilityMenu.tsx`](../FRONTEND/src/components/AccessibilityMenu.tsx), [`ShowcaseProductCard.tsx`](../FRONTEND/src/components/ShowcaseProductCard.tsx) e [`SalesReportModal.tsx`](../FRONTEND/src/components/SalesReportModal.tsx). |
| **Funil Analítico O2O** | Cruzamento real `Desejos × Procuras WhatsApp` por técnica e peça sem consumo adicional de linhas no banco. | Migration `0005_indicadores_o2o_views.py` e `GET /api/analytics/o2o/`. |
