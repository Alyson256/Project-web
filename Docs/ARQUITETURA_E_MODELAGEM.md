# Arquitetura de Software, Modelagem Relacional e Fluxos de Estado

> **Navegação:** [README Raiz (PT)](../README.md) · [Root README (EN)](README.en.md) · [RBAC, LGPD e Acessibilidade](SEGURANCA_LGPD_E_ACESSIBILIDADE.md) · [Referência da API REST](API_REFERENCE.md)

Este documento detalha as decisões arquiteturais, o Modelo Entidade-Relacionamento (MER), o dicionário de dados, as máquinas de estado e os diagramas de sequência da plataforma **Associação Julieta Barros**, servindo como subsídio metodológico e técnico para documentação científica e manutenção evolutiva.

---

## 1. Decisões Arquiteturais Fundamentais (ADRs)

### ADR-01: Modelo O2O (*Online-to-Offline*) Desintermediado
- **Contexto:** Associações comunitárias de artesanato tradicional compostas majoritariamente por artesãos idosos enfrentam barreiras severas com plataformas de *e-commerce* convencionais (taxas por transação, gestão complexa de frete, estornos e exposição de dados financeiros/fiscais de compradores).
- **Decisão:** Adotar uma vitrine curada com **geração de demanda qualificada** (Lista de Desejos + Contato Direto via WhatsApp *opt-in*) e fechamento presencial ou direto entre comprador e produtor.
- **Consequência:** Custo transacional zero para o artesão, eliminação de armazenamento de cartões/CPF de visitantes (redução drástica de risco sob a LGPD) e registro quantitativo de interesse (`contatos_recebidos` e `DesejoVisitante`) para planejamento produtivo da associação.

### ADR-02: Desacoplamento Estrito SPA/PWA + API REST Relacional (Sem *Vendor Lock-in*)
- **Contexto:** Projetos de extensão e tecnologia social frequentemente sofrem descontinuidade quando atrelados a plataformas BaaS proprietárias cujos planos gratuitos mudam ou cujos SDKs inflam o pacote cliente.
- **Decisão:** Padronizar a camada cliente em **React 19 + TypeScript (`strict`) + Vite PWA** e a camada servidora em **Django 6.1 + Django REST Framework + PostgreSQL**, removendo completamente o SDK cliente do Firebase (~144 KiB economizados no precache PWA) em favor de **Google OAuth 2.0 OIDC puro + `google-auth` + `SimpleJWT`**.
- **Consequência:** Portabilidade total para qualquer VPS, container Linux ou nuvem acadêmica/comunitária, backups SQL determinísticos (`pg_dump`) e carregamento rápido em redes móveis 3G/4G.

### ADR-03: Conversão de Mídia Base64/Multipart em Arquivos Verificados no Disco
- **Contexto:** Armazenar imagens codificadas em Base64 dentro de colunas JSON no banco ou no `localStorage` do navegador (~5 MB de limite por origem) provoca `QuotaExceededError` e degrada a performance de leitura.
- **Decisão:** Comprimir fotografias no cliente via HTML5 Canvas (`WebP`/`JPEG`, alvo ~160 KB) e, no recebimento pelo Django (`media_utils.py`), decodificar e verificar a integridade binária via `Pillow` (`Image.verify()`, limite de 5 MB), gravando arquivos reais em `MEDIA_ROOT` (`/media/produtos/` e `/media/galeria/`) e retornando apenas URLs HTTP leves.
- **Consequência:** Consultas JSON de baixíssima latência, proteção contra upload de arquivos maliciosos disfarçados de imagem e eliminação de estouro de cota no cliente.

### ADR-04: Analytics O2O via *Views* SQL de Custo Zero e Higiene Temporal da Agenda
- **Contexto:** Bancos PostgreSQL gerenciados em planos gratuitos (como o *Free Plan* do Supabase) possuem limites estritos de armazenamento, conexões simultâneas e transferência. Gravar tabelas extras de eventos analíticos a cada clique inflaria rapidamente a cota da associação.
- **Decisão:**
  1. Suportar conexão via `DATABASE_URL` compatível com *Session Pooler* (`5432`) e *Transaction Pooler* (`6543`, ajustando `CONN_MAX_AGE = 0`) com `sslmode=require` automático para hosts remotos.
  2. Consolidar o funil **Lista de Desejos × Procuras no WhatsApp** diretamente por *Views* relacionais (`0005_indicadores_o2o_views.py` e [`BACKEND/sql/supabase_o2o_hardening_and_views.sql`](../BACKEND/sql/supabase_o2o_hardening_and_views.sql): `vw_indicadores_o2o_tecnica`, `vw_indicadores_o2o_peca`, `vw_funil_o2o_associacao` e `vw_metricas_o2o_por_produtor`), calculando engajamento sobre `Produto` e `DesejoVisitante` com custo zero de linhas extras.
  3. Implementar higiene automática de ciclo de vida: eventos comunitários cuja `data_hora` já ocorreu são purgados automaticamente no servidor (`_purge_expired_events`) e sincronizados por cronômetro em tempo real no cliente, complementados pela rotina SQL `fn_manutencao_cota_associacao()`.
- **Consequência:** Inteligência real de demanda artesanal para produtores e gestão sem onerar o armazenamento do banco nem deixar eventos passados poluindo a vitrine pública.

---

## 2. Modelo Entidade-Relacionamento (MER)

```mermaid
erDiagram
    AUTH_USER ||--|| PERFIL_MEMBRO : "1:1 estende"
    PERFIL_MEMBRO ||--o{ PRODUTO : "1:N produz"
    PERFIL_MEMBRO ||--o{ DESEJO_VISITANTE : "1:N guarda"
    PRODUTO ||--o{ DESEJO_VISITANTE : "1:N recebe"
    PERFIL_MEMBRO ||--o{ CHAMADO : "1:N abre"
    PERFIL_MEMBRO ||--o{ LOG_AUDITORIA : "1:N executa"

    AUTH_USER {
        int id PK
        string username UK
        string email
        string first_name
        string last_name
        boolean is_staff
        boolean is_superuser
    }

    PERFIL_MEMBRO {
        int id PK
        int user_id FK, UK
        string role "ADMIN | GESTOR | PRODUTOR | APRENDIZ | APRENDIZ_GESTOR | VISITANTE"
        string uid_externo "Subject OAuth2 indexado"
        string foto_url
        boolean email_verificado
        string telefone_whatsapp
        boolean whatsapp_autorizado "Opt-in LGPD"
        boolean receber_contatos_agora
        boolean ativo
        string status_cooperativa "ativo | treinamento | em_aprovacao"
        int etapas_concluidas
        int total_etapas
        json itens_praticados
    }

    PRODUTO {
        int id PK
        int produtor_id FK
        string nome
        string tecnica
        string categoria
        text descricao
        decimal preco "10,2"
        int estoque
        boolean disponivel
        string status "rascunho | em_revisao | ajuste_solicitado | publicado"
        text feedback_ajuste
        int contatos_recebidos
        string imagem "ImageField <= 5MB"
        string imagem_url_externa
        datetime criado_em
        datetime atualizado_em
    }

    DESEJO_VISITANTE {
        int id PK
        int visitante_id FK "UK composta (visitante, produto)"
        int produto_id FK "UK composta (visitante, produto)"
        datetime criado_em
    }

    EVENTO {
        int id PK
        string titulo
        string tipo "Curso | Oficina | Feira | Outro Evento"
        text descricao
        datetime data_hora
        string local
        string instrutor
        string vagas
        boolean ativo
        string imagem "ImageField <= 5MB"
        datetime criado_em
    }

    AVISO {
        int id PK
        string titulo
        string categoria "Mudanca | Publicacao | Aviso"
        text resumo
        text conteudo
        string autor
        string data_exibicao
        boolean ativo
        datetime criado_em
    }

    CHAMADO {
        int id PK
        int autor_id FK
        string autor_nome
        string autor_cargo
        string categoria "produtor | tecnico"
        string titulo
        string tela_origem
        string status "aberto | fechado"
        string status_exibicao
        string status_aprovacao
        text motivo_aprovacao
        json mensagens
        datetime criado_em
        datetime atualizado_em
    }

    SECAO_COOPERATIVA {
        int id PK
        string chave UK "siteContent | trash | promotions | publicEvents"
        json dados
        datetime atualizado_em
    }

    LOG_AUDITORIA {
        int id PK
        int ator_id FK
        string acao
        text detalhes
        string usuario_nome "Anonimiza ADMIN como Suporte tecnico"
        datetime criado_em
    }
```

---

## 3. Máquina de Estados Editorial do Catálogo (`Produto.status`)

Para preservar a qualidade visual e informacional da **Vitrine Rosa Mística** e evitar condições de corrida entre artesão e curadoria, toda peça real segue uma máquina de estados determinística validada no servidor:

```mermaid
stateDiagram-v2
    [*] --> em_revisao : Produtor cadastra peça (POST /api/products/)
    em_revisao --> publicado : Gestor/Admin aprova (POST /approve/)
    em_revisao --> ajuste_solicitado : Gestor/Admin pede ajuste com motivo (POST /request-adjustment/)
    ajuste_solicitado --> em_revisao : Produtor edita dados editoriais (PATCH /api/products/:id/)
    publicado --> publicado : Produtor atualiza estoque/disponibilidade

    note right of em_revisao
      Edição e exclusão pelo Produtor ficam
      bloqueadas (HTTP 400) durante a análise
      para evitar conflito de revisão.
      Peça oculta da vitrine pública.
    end note

    note right of publicado
      Visível na Vitrine Pública e
      elegível para Lista de Desejos
      e contato via WhatsApp.
    end note
```

---

## 4. Fluxos de Sequência Principais

### 4.1 Autenticação Social Google OAuth 2.0 + Sessão `SimpleJWT`

```mermaid
sequenceDiagram
    actor U as Usuário (Navegador)
    participant FE as Frontend (AuthProvider)
    participant G as Google OAuth 2.0 (OIDC)
    participant BE as Backend Django (/api/auth/google-sync/)
    participant DB as PostgreSQL

    U->>FE: Clica em "Entrar com Google"
    FE->>FE: Gera nonce criptográfico em sessionStorage
    FE->>G: Abre fluxo OIDC (response_type=id_token, scope=openid email profile)
    G-->>FE: Retorna id_token assinado pelo Google
    FE->>FE: Valida nonce local
    FE->>BE: POST /api/auth/google-sync/ { id_token }
    BE->>G: Verifica assinatura RSA/chaves públicas (google-auth)
    BE->>DB: Busca/Cria User + PerfilMembro (padrão inicial: VISITANTE; preserva cargos existentes)
    BE-->>FE: HTTP 200 { user, role, access (SimpleJWT), refresh }
    FE->>FE: Armazena access JWT em sessionStorage e sincroniza estado RBAC
```

### 4.2 Fluxo O2O da Lista de Desejos (Visitante ↔ Produtor com Anonimização LGPD)

```mermaid
sequenceDiagram
    actor V as Visitante Autenticado
    participant FE as Frontend (ProductContext)
    participant BE as Backend Django (DRF)
    participant DB as PostgreSQL (DesejoVisitante)
    actor P as Produtor (Painel do Produtor)

    V->>FE: Toque em "Guardar nos desejos" na peça #42
    FE->>FE: Atualização otimista imediata (aria-pressed=true, +1 contador)
    FE->>BE: POST /api/products/42/wishlist/ { action: "add" }
    BE->>DB: get_or_create DesejoVisitante(visitante, produto=42) [UniqueConstraint]
    DB-->>BE: Contagem real distinta atualizada
    BE-->>FE: HTTP 200 { wishlisted: true, wishlistCount: N, productIds: [...] }

    P->>FE: Abre Painel do Produtor (StandardDashboard)
    FE->>BE: GET /api/producer/wishlist-summary/?mine=true (Bearer JWT)
    BE->>DB: Filtra DesejoVisitante onde produto.produtor == P e agrupa por visitante
    BE->>BE: Anonimiza nome do visitante ("João Visitante" -> "João V.", sem e-mail/telefone)
    BE-->>FE: HTTP 200 { totalWishes, visitorsCount, byVisitor: [{ visitorLabel: "João V.", wishesCount: 2, pieceTitles: [...] }] }
    FE-->>P: Renderiza selo em cada peça + quadro "Desejos por Visitante nas Suas Peças"
```

---

## 5. Prevenção de Consultas N+1 e Escalabilidade de Leitura

Nas rotas de listagem de catálogo (`ProductsCollectionView` e `ProdutoViewSet`), o Django executa:
1. `select_related("produtor__user")`: carrega dados da peça, perfil do artesão e registro `auth_user` em um único `JOIN` SQL.
2. `annotate(desejos_total=Count("desejos", distinct=True))`: agrega no próprio PostgreSQL a quantidade de desejos de cada peça sem disparar `SELECT COUNT(*)` por linha.
3. Pré-carregamento em lote (`wishlisted_ids`) no contexto do serializer para usuários autenticados, resolvendo `isWishlisted` em $O(1)$ em memória para todo o catálogo.
