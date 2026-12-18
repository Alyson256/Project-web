# Backend API REST — Associação Julieta Barros

🌐 **Idioma / Language:** **Português (BR)** | [**English Version (EN)**](README.en.md)

> **Links do Ecossistema:** [Visão Geral Fullstack (PT)](../README.md) · [Fullstack Overview (EN)](../Docs/README.en.md) · [Frontend (PT)](../FRONTEND/README.md) · [Frontend (EN)](../FRONTEND/src/documents/READMEENG.MD) · [Referência Detalhada da API](../Docs/API_REFERENCE.md)

API RESTful, motor de controle de acesso baseado em papéis (**RBAC de 6 níveis**), curadoria editorial de catálogo, gestão de mídia e persistência relacional desenvolvidos em **Python + Django + Django REST Framework + PostgreSQL** para a **Associação Julieta Barros** e o **Departamento de Vendas Rosa Mística**.

---

## 1. Stack Tecnológica

| Componente | Versão / Pacote | Finalidade |
| :--- | :--- | :--- |
| **Framework Web** | `Django==6.1.3` | Núcleo ORM relacional, migrations, segurança HTTP e painel Django Admin. |
| **API REST** | `djangorestframework==3.18.3` | Serialização JSON, `APIView`/`ViewSets`, permissões e *Rate Throttling*. |
| **Autenticação JWT & OAuth2** | `djangorestframework_simplejwt==5.5.1`, `google-auth==2.63.1`, `PyJWT==2.15.1` | Verificação criptográfica de ID Tokens Google no servidor (transporte `urllib` nativo) e emissão de pares JWT (`access`/`refresh`). |
| **Banco de Dados** | `psycopg2-binary==2.9.13` (PostgreSQL) | Persistência transacional (`julieta_db`) com suporte a SQLite em memória para testes rápidos isolados (`USE_SQLITE_FOR_TESTS=1`). |
| **Processamento de Mídia** | `pillow==13.0.0` | Verificação real de integridade binária de imagens (JPG, PNG, WebP até 5 MB) e conversão automática de Data URLs Base64 em arquivos em `MEDIA_ROOT`. |
| **CORS & Ambiente** | `django-cors-headers==4.9.0`, `python-dotenv==1.2.4` | Isolamento de origens permitidas e leitura estrita de segredos via `.env`. |

---

## 2. Estrutura de Diretórios

```text
BACKEND/
├── associacao/                  # Aplicação de domínio da associação
│   ├── migrations/              # Histórico evolutivo do banco (0001 a 0004)
│   │   ├── 0001_initial.py
│   │   ├── 0002_perfilmembro_refactor.py
│   │   ├── 0003_aviso_secaocooperativa_alter_evento_options_and_more.py
│   │   └── 0004_desejovisitante.py
│   ├── admin.py                 # Registro completo das 8 entidades no Django Admin
│   ├── authentication.py        # CooperativeJWTAuthentication + verificação Google OAuth2
│   ├── media_utils.py           # Decodificação Base64 -> arquivo verificado via Pillow
│   ├── models.py                # Modelos relacionais, RBAC e UniqueConstraints
│   ├── serializers.py           # DTOs 1:1 com TypeScript + serializers retrocompatíveis PT-BR
│   ├── tests.py                 # Suíte automatizada (8 testes cobrindo segurança, RBAC e fluxos)
│   ├── urls.py                  # Roteamento REST tolerante a barra final (/?$)
│   └── views.py                 # Regras de negócio, curadoria, desejos, chamados e auditoria
├── core/                        # Configurações globais do servidor Django
│   ├── settings.py              # Segurança por ambiente (.env), DRF, SimpleJWT, CORS e MEDIA
│   ├── urls.py                  # Roteador raiz (/admin/, /api/, /media/)
│   ├── asgi.py / wsgi.py        # Interfaces de deploy ASGI/WSGI
├── .env.example                 # Modelo documentado de variáveis de ambiente
├── manage.py                    # Utilitário CLI do Django
├── readme.md                    # Esta documentação (PT-BR)
├── README.en.md                 # English Backend Documentation
└── requirements.txt             # Dependências pinadas em UTF-8
```

---

## 3. Modelagem Relacional e RBAC

### 3.1 Entidades de Domínio (`associacao/models.py`)
1. **`PerfilMembro` (`OneToOneField -> auth.User`):** Estende o usuário com os **6 cargos do sistema** (`ADMIN`, `GESTOR`, `PRODUTOR`, `APRENDIZ`, `APRENDIZ_GESTOR`, `VISITANTE`), mapeados bidirecionalmente e sem sensibilidade a caixa para os papéis do Frontend (`adm`, `gestor`, `produtor`, `aprendiz`, `aprendiz_gestor`, `visitante`). Armazena configurações *opt-in* de WhatsApp (`telefone_whatsapp`, `whatsapp_autorizado`, `receber_contatos_agora`) e progresso de treinamento.
2. **`Produto`:** Peça artesanal vinculada ao `PerfilMembro` produtor, contendo `nome`, `tecnica`, `categoria`, `descricao`, `preco`, `estoque`, `disponivel`, `imagem` (`ImageField`), `contatos_recebidos` e máquina de estados editorial (`rascunho`, `em_revisao`, `ajuste_solicitado`, `publicado`) + `feedback_ajuste`.
3. **`DesejoVisitante`:** Tabela associativa da **Lista de Desejos** (`visitante` ↔ `produto`) com `UniqueConstraint(fields=["visitante", "produto"])`, impedindo inflação artificial de contadores e permitindo agregação por visitante para cada produtor com anonimização LGPD (`"João V."`).
4. **`Evento`:** Cursos, oficinas e feiras do espaço comunitário (`titulo`, `tipo`, `descricao`, `data_hora`, `local`, `instrutor`, `vagas`, `ativo`, `imagem`).
5. **`Aviso`:** Comunicados institucionais (`Mudança`, `Publicação`, `Aviso`).
6. **`Chamado`:** Dúvidas de produtores para a gestão (`categoria="produtor"`) e chamados técnicos (`categoria="tecnico"`), com histórico JSON de mensagens e fluxo de aprovação técnica.
7. **`SecaoCooperativa`:** Armazenamento estruturado JSON para seções institucionais dinâmicas (`siteContent`, `trash`, `promotions`, `publicEvents`), convertendo automaticamente fotos da equipe/galeria enviadas em Base64 para arquivos reais em `/media/galeria/`.
8. **`LogAuditoria`:** Trilha imutável de ações sensíveis (promoções, reversões, aprovações/ajustes de peças, exclusões e alterações institucionais), anonimizando ações de `ADMIN` sob o rótulo `"Suporte técnico"`.

---

## 4. Resumo dos Endpoints REST (`/api/`)

> A especificação completa de payloads e códigos HTTP encontra-se em [Docs/API_REFERENCE.md](../Docs/API_REFERENCE.md). Todas as rotas aceitam chamadas com ou sem barra final (`/`).

| Rota | Métodos | Permissão Mínima | Descrição |
| :--- | :--- | :--- | :--- |
| `/api/health/` | `GET`, `HEAD` | Pública | Verifica saúde da aplicação e conexão ativa com o banco de dados. |
| `/api/auth/google-sync/` e `/api/auth/sync/` | `POST` | Pública (Token Google/JWT) | Valida ID Token Google via `google-auth`, sincroniza `PerfilMembro` (novas contas entram como `visitante`) e emite JWT `SimpleJWT`. |
| `/api/cooperative/members/` | `GET` | `GESTOR` ou `ADMIN` | Lista membros ativos e progresso de treinamento. |
| `/api/cooperative/members/me/contact/` | `GET`, `PATCH` | `PRODUTOR`, `GESTOR`, `ADMIN` | Lê ou atualiza WhatsApp, consentimento LGPD e disponibilidade de atendimento. |
| `/api/cooperative/members/<id>/role/` | `PATCH` | `GESTOR` ou `ADMIN` | Altera cargo/progresso com auditoria automática (**bloqueia** auto-alteração e impede `GESTOR` de conceder ou alterar `ADMIN`). |
| `/api/products/` | `GET`, `POST` | `GET` Público* / `POST` Produtor+ | Lista peças (público vê apenas `publicado`; produtor vê também as suas; gestão vê todas) com `wishlistCount` anotado. `POST` cria peça em `em_revisao`. |
| `/api/products/<pk>/` | `GET`, `PATCH`, `DELETE` | Dono (se não `em_revisao`) ou Gestão | Detalha, edita ou exclui peça. Edição de peça com `ajuste_solicitado` reenvia automaticamente para `em_revisao`. |
| `/api/products/<pk>/approve/` | `POST` | `GESTOR` ou `ADMIN` | Aprova peça (`status="publicado"`), limpa feedback pendente e grava auditoria. |
| `/api/products/<pk>/request-adjustment/` | `POST` | `GESTOR` ou `ADMIN` | Marca peça como `ajuste_solicitado` com motivo obrigatório e grava auditoria. |
| `/api/products/<pk>/register-contact/` | `POST` | Pública | Incrementa atomicamente (`F("contatos_recebidos") + 1`) o contador de interesse via WhatsApp. |
| `/api/wishlist/` | `GET` | Autenticado | Retorna os IDs das peças publicadas salvas na Lista de Desejos do usuário atual. |
| `/api/products/<pk>/wishlist/` | `POST`, `DELETE` | Autenticado | Adiciona, alterna ou remove peça publicada da Lista de Desejos de forma idempotente. |
| `/api/producer/wishlist-summary/` | `GET` | `PRODUTOR`, `GESTOR`, `ADMIN` | Retorna total de desejos nas peças do produtor e quantos desejos cada visitante colocou (rótulo anonimizado LGPD + títulos das peças). |
| `/api/analytics/o2o/` | `GET` | `PRODUTOR`, `GESTOR`, `ADMIN` | Indicadores Agregados O2O (Desejos × Procuras no WhatsApp) por técnica e peça, apoiados pelas VIEWs SQL `vw_indicadores_o2o_tecnica` e `vw_indicadores_o2o_peca`. |
| `/api/events/`, `/api/announcements/` | `GET`, `POST` | `GET` Público / `POST` Gestão | Agenda comunitária e mural de avisos. |
| `/api/tickets/`, `/api/tickets/<pk>/status/` | `GET`, `POST`, `PATCH` | Membros internos (exceto Visitante) | Central de dúvidas do produtor e chamados de suporte técnico. |
| `/api/audit-logs/` | `GET` | `GESTOR` ou `ADMIN` | Lista os 200 registros mais recentes de auditoria administrativa. |
| `/api/cooperative/store/`, `/<section>/` | `GET`, `PUT` | `GET` Filtrado por RBAC / `PUT` Membro+ | Leitura e gravação das seções institucionais (`siteContent`, `trash`, `promotions`, etc.). |
| `/api/produtos/`, `/api/eventos/` | `GET` | Pública | Endpoints retrocompatíveis em português filtrados por `status="publicado"` / `ativo=True`. |

---

## 5. Configuração Local e Execução de Testes

### Variáveis de Ambiente (`.env`)
Copie `.env.example` para `.env`. Em produção (`DEBUG=False`), o Django bloqueia a inicialização caso `SECRET_KEY` esteja ausente ou use prefixo `django-insecure-`, ou caso `ALLOWED_HOSTS` esteja vazio, ativando automaticamente `SECURE_CONTENT_TYPE_NOSNIFF`, `X_FRAME_OPTIONS = "DENY"`, `SESSION_COOKIE_SECURE` e `CSRF_COOKIE_SECURE`.

### Comandos Principais
```bash
# Aplicar migrations no PostgreSQL configurado no .env
python manage.py migrate

# Verificar integridade da configuração Django
python manage.py check

# Executar a suíte completa de testes automatizados (em memória com SQLite isolado)
# Windows PowerShell:
$env:USE_SQLITE_FOR_TESTS="1"; python manage.py test associacao --verbosity 2

# Linux / macOS:
USE_SQLITE_FOR_TESTS=1 python manage.py test associacao --verbosity 2
```
