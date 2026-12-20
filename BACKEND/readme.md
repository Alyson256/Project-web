# Backend API REST — Associação Julieta Barros

🌐 **Idioma / Language:** **Português (BR)** | [**English Version (EN)**](README.en.md)

> **Contexto Acadêmico, Licenciamento e Citação:** Consulte o [`README.md` raiz](../README.md) (e [`CITATION.cff`](../CITATION.cff) / [`license.md`](../license.md)).
> **Especificações Completas:** [Arquitetura & MER](../Docs/ARQUITETURA_E_MODELAGEM.md) · [RBAC & LGPD](../Docs/SEGURANCA_LGPD_E_ACESSIBILIDADE.md) · [Referência da API REST](../Docs/API_REFERENCE.md) · [Frontend PWA](../FRONTEND/README.md)

Documentação operacional da camada servidora (**Python + Django + Django REST Framework + PostgreSQL/Supabase**): motor **RBAC de 6 níveis**, autenticação **Google OAuth 2.0 + SimpleJWT**, curadoria editorial de catálogo, motor de mídia `Pillow` e *Views* SQL de indicadores **O2O**.

---

## 1. Stack Tecnológica e Versões Fixadas (`requirements.txt`)

| Componente | Pacote / Versão Fixada | Papel Técnico na Camada |
| :--- | :--- | :--- |
| **Framework Web** | `Django==6.1.3` | Núcleo ORM relacional, migrações determinísticas, segurança HTTP e painel Django Admin. |
| **API REST** | `djangorestframework==3.18.3` | Serialização JSON, `APIView`/`ViewSets`, imposição de permissões e *Rate Throttling* (`120/min` anon, `300/min` auth). |
| **Autenticação JWT & OAuth2** | `djangorestframework_simplejwt==5.5.1`, `google-auth==2.63.1`, `PyJWT==2.15.1` | Verificação criptográfica de *ID Tokens* Google no servidor (transporte `urllib` nativo, sem `requests`) e emissão de pares JWT (`access` 8h / `refresh` 7d). |
| **Banco de Dados** | `psycopg2-binary==2.9.13` | Persistência PostgreSQL (`DATABASE_URL` / Supabase Pooler com `sslmode=require` automático em hosts remotos) e fallback SQLite isolado para testes (`USE_SQLITE_FOR_TESTS=1`). |
| **Processamento de Mídia** | `pillow==13.0.0` | Verificação binária (`Image.verify()`) de JPG, PNG e WebP (limite 5 MB) e conversão automática de Data URLs Base64 em arquivos reais em `MEDIA_ROOT`. |
| **CORS & Ambiente** | `django-cors-headers==4.9.0`, `python-dotenv==1.2.4` | Isolamento estrito de origens permitidas e carregamento de segredos via `.env`. |

---

## 2. Estrutura de Diretórios

```text
BACKEND/
├── associacao/                  # Aplicação principal de domínio
│   ├── migrations/              # Evolução versionada do schema e views SQL (0001 a 0005)
│   │   ├── 0001_initial.py
│   │   ├── 0002_perfilmembro_refactor.py
│   │   ├── 0003_aviso_secaocooperativa_alter_evento_options_and_more.py
│   │   ├── 0004_desejovisitante.py
│   │   └── 0005_indicadores_o2o_views.py
│   ├── admin.py                 # Registro das 8 entidades no Django Admin
│   ├── authentication.py        # CooperativeJWTAuthentication + verificação Google OAuth2
│   ├── media_utils.py           # Decodificação Base64 -> arquivo verificado via Pillow
│   ├── models.py                # Modelos relacionais, RBAC de 6 cargos e UniqueConstraints
│   ├── serializers.py           # DTOs 1:1 com TypeScript + serializers retrocompatíveis PT-BR
│   ├── tests.py                 # Suíte automatizada (10 testes: RBAC, OAuth2, LGPD, mídia, agenda e O2O)
│   ├── urls.py                  # Roteamento REST tolerante a barra final (/?$)
│   └── views.py                 # Regras de negócio, curadoria, desejos, analytics O2O, agenda e auditoria
├── core/                        # Configuração global do servidor Django
│   ├── settings.py              # Hardening (.env), DATABASE_URL/Pooler SSL, DRF, SimpleJWT, CORS e MEDIA
│   ├── urls.py                  # Roteador raiz (/admin/, /api/, /media/)
│   └── asgi.py / wsgi.py        # Pontos de entrada ASGI/WSGI para deploy
├── sql/                         # Provisionamento complementar PostgreSQL / Supabase
│   └── supabase_o2o_hardening_and_views.sql
├── .env.example                 # Gabarito documentado de variáveis de ambiente
├── manage.py                    # Utilitário CLI do Django
└── requirements.txt             # Dependências Python fixadas em UTF-8
```

---

## 3. Modelos Relacionais (`associacao/models.py`)

1. **`PerfilMembro` (`OneToOneField -> auth.User`):** 6 cargos (`ADMIN`, `GESTOR`, `PRODUTOR`, `APRENDIZ`, `APRENDIZ_GESTOR`, `VISITANTE`), mapeados bidirecionalmente para o Frontend; configurações *opt-in* de WhatsApp (`telefone_whatsapp`, `whatsapp_autorizado`, `receber_contatos_agora`) e progresso de treino.
2. **`Produto`:** Peça vinculada ao `PerfilMembro` produtor (`nome`, `tecnica`, `categoria`, `descricao`, `preco`, `estoque`, `disponivel`, `imagem`, `contatos_recebidos`) e máquina de estados (`rascunho`, `em_revisao`, `ajuste_solicitado`, `publicado`) + `feedback_ajuste`.
3. **`DesejoVisitante`:** Relação `visitante` ↔ `produto` com `UniqueConstraint(fields=["visitante", "produto"])` e anonimização LGPD (`"João V."`) nos resumos por produtor.
4. **`Evento`:** Programação comunitária com purga automática no servidor (`_purge_expired_events`) para `data_hora < timezone.now()` e exclusão manual (`DELETE`).
5. **`Aviso`:** Comunicados institucionais (`Mudança`, `Publicação`, `Aviso`).
6. **`Chamado`:** Dúvidas de produtores (`categoria="produtor"`) e chamados técnicos (`categoria="tecnico"`).
7. **`SecaoCooperativa`:** Seções institucionais JSON (`siteContent`, `trash`, `promotions`, `publicEvents`), persistindo fotos Base64 em `/media/galeria/`.
8. **`LogAuditoria`:** Trilha imutável de auditoria administrativa (anonimizando `ADMIN` como `"Suporte técnico"`).

---

## 4. Resumo Operacional de Endpoints (`/api/`)

> Payloads completos e códigos de resposta em [`../Docs/API_REFERENCE.md`](../Docs/API_REFERENCE.md). Todas as rotas aceitam chamadas com ou sem `/` final.

| Rota | Métodos | Permissão Mínima | Descrição |
| :--- | :--- | :--- | :--- |
| `/api/health/` | `GET`, `HEAD` | Pública | Saúde do Django e conectividade ativa com o PostgreSQL (`200` / `503`). |
| `/api/auth/google-sync/` e `/api/auth/sync/` | `POST` | Pública (Token Google/JWT) | Valida *ID Token* Google, sincroniza `PerfilMembro` (padrão `visitante`) e emite `SimpleJWT`. |
| `/api/cooperative/members/` | `GET` | `GESTOR`, `ADMIN` | Lista membros ativos e progresso de treinamento. |
| `/api/cooperative/members/me/contact/` | `GET`, `PATCH` | `PRODUTOR`+ | Lê/atualiza WhatsApp, consentimento LGPD e disponibilidade de atendimento. |
| `/api/cooperative/members/<id>/role/` | `PATCH` | `GESTOR`, `ADMIN` | Atualiza cargo/progresso com auditoria (bloqueia auto-alteração e escalonamento para `ADMIN`). |
| `/api/products/` e `/api/products/<pk>/` | `GET`, `POST`, `PATCH`, `DELETE` | `GET` Público* / Escrita Produtor+ | CRUD editorial do catálogo com `wishlistCount` anotado via ORM (`Count` distinto). |
| `/api/products/<pk>/approve/` e `/request-adjustment/` | `POST` | `GESTOR`, `ADMIN` | Aprova peça (`publicado`) ou solicita ajuste (`ajuste_solicitado`) com motivo obrigatório. |
| `/api/products/<pk>/register-contact/` | `POST` | Pública | Incremento atômico (`F("contatos_recebidos") + 1`) de procura via WhatsApp. |
| `/api/wishlist/` e `/api/products/<pk>/wishlist/` | `GET`, `POST`, `DELETE` | Autenticado | Consulta e alternância idempotente de peças na Lista de Desejos do usuário. |
| `/api/producer/wishlist-summary/` | `GET` | `PRODUTOR`, `GESTOR`, `ADMIN` | Desejos agrupados por visitante anonimizado (`"João V."`) nas peças do produtor (`?mine=true\|false`). |
| `/api/analytics/o2o/` | `GET` | `PRODUTOR`, `GESTOR`, `ADMIN` | Funil O2O (`Desejos × Procuras WhatsApp`) por técnica e peça (`?scope=mine\|association`), apoiado nas *Views* SQL da migration `0005`. |
| `/api/events/` e `/api/events/<pk>/` | `GET`, `POST`, `DELETE` | `GET` Público / Escrita Gestão | Lista agenda ativa (purgando expirados), cria eventos e exclui manualmente. |
| `/api/announcements/`, `/api/tickets/`, `/api/audit-logs/` | `GET`, `POST`, `PATCH` | Filtrado por RBAC | Avisos públicos, central interna de chamados e histórico de auditoria (últimos 200 registros). |
| `/api/cooperative/store/` e `/<section>/` | `GET`, `PUT` | `GET` RBAC / `PUT` Produtor+ | Leitura e atualização das seções institucionais dinâmicas. |
| `/api/produtos/` e `/api/eventos/` | `GET` | Pública | Rotas retrocompatíveis em português (`status="publicado"` / `ativo=True`). |

---

## 5. Variáveis de Ambiente (`.env`) e Hardening de Produção

Copie `.env.example` para `.env`:

| Variável | Obrigatória em Prod (`DEBUG=False`) | Descrição Técnica |
| :--- | :---: | :--- |
| `SECRET_KEY` | Sim | Chave criptográfica Django/JWT (o boot falha em `DEBUG=False` se ausente ou iniciada por `django-insecure-`). |
| `DEBUG` | Sim (`False`) | Desativa tokens locais `dev_*` e habilita `SECURE_CONTENT_TYPE_NOSNIFF`, `X_FRAME_OPTIONS="DENY"`, `SESSION_COOKIE_SECURE` e `CSRF_COOKIE_SECURE`. |
| `ALLOWED_HOSTS` | Sim | Lista separada por vírgulas de hosts permitidos (obrigatória quando `DEBUG=False`). |
| `DATABASE_URL` | Recomendada | URI PostgreSQL única (ex.: Supabase *Session Pooler* porta `5432` ou *Transaction Pooler* `6543` com `CONN_MAX_AGE=0` e `sslmode=require` automático). Alternativa: `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_PORT`, `DB_SSLMODE`. |
| `CORS_ALLOWED_ORIGINS` / `CSRF_TRUSTED_ORIGINS` | Sim | Origens autorizadas do Frontend SPA/PWA separadas por vírgulas. |
| `GOOGLE_OAUTH_CLIENT_ID` | Recomendada | Validação estrita do claim `aud` nos *ID Tokens* OAuth 2.0 recebidos em `/api/auth/google-sync/`. |

---

## 6. Setup Local, Provisionamento SQL e Testes

```bash
cd BACKEND
python -m venv venv
venv\Scripts\activate          # Linux/macOS: source venv/bin/activate
pip install -r requirements.txt
copy .env.example .env

# Aplicar migrações (0001 a 0005, incluindo views O2O) e validar configuração
python manage.py migrate
python manage.py check

# Iniciar servidor de desenvolvimento em http://127.0.0.1:8000
python manage.py runserver
```

- **Hardening adicional no Supabase:** Após `migrate`, execute [`sql/supabase_o2o_hardening_and_views.sql`](sql/supabase_o2o_hardening_and_views.sql) no *SQL Editor* para ativar RLS em todas as tabelas `public`, revogar acesso direto PostgREST (`anon`/`authenticated`) e instalar `vw_funil_o2o_associacao`, `vw_metricas_o2o_por_produtor` e `fn_manutencao_cota_associacao()`.
- **Execução isolada da suíte de testes (sem exigir conexão externa ao PostgreSQL):**
  ```bash
  # Windows PowerShell:
  $env:USE_SQLITE_FOR_TESTS="1"; python manage.py test associacao --verbosity 2

  # Linux / macOS:
  USE_SQLITE_FOR_TESTS=1 python manage.py test associacao --verbosity 2
  ```
