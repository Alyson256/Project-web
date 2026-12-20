# Referência Completa da API REST (`/api/`)

> **Navegação:** [README Raiz (PT)](../README.md) · [Root README (EN)](README.en.md) · [Backend (PT)](../BACKEND/readme.md) · [Backend (EN)](../BACKEND/README.en.md) · [Arquitetura e Modelagem](ARQUITETURA_E_MODELAGEM.md)

Especificação técnica de todos os endpoints expostos pelo servidor **Django REST Framework** (`BACKEND/associacao/`).

---

## 1. Convenções Gerais

- **Base URL Local:** `http://127.0.0.1:8000/api` (ou `/api` via proxy Vite em `http://localhost:3000/api`).
- **Tolerância a Barra Final:** Todas as rotas utilizam expressões `/?$`, aceitando requisições com ou sem `/` ao final (evitando erros de redirecionamento `301` em chamadas `POST`/`PATCH`/`PUT`/`DELETE`).
- **Autenticação:** Header `Authorization: Bearer <SimpleJWT_access_token>` emitido por `/api/auth/google-sync/`.
  - *Apenas quando `DEBUG=True` (desenvolvimento local):* aceita também tokens de simulação `Bearer dev_<cargo>` (`dev_visitante`, `dev_aprendiz`, `dev_aprendiz_gestor`, `dev_produtor`, `dev_gestor`, `dev_adm`).
- **Limites de Taxa (*Rate Throttling*):**
  - Visitantes anônimos (`AnonRateThrottle`): `120 requisições/minuto`
  - Usuários autenticados (`UserRateThrottle`): `300 requisições/minuto`
- **Padrão de Erro JSON:**
  ```json
  { "detail": "Mensagem legível explicando a validação ou restrição de permissão." }
  ```

---

## 2. Saúde e Autenticação

### `GET /api/health/`
Verifica disponibilidade do serviço Django e conexão ativa com o banco de dados.
- **Autenticação:** Pública
- **Resposta `200 OK` (ou `503 Service Unavailable` se o banco cair):**
  ```json
  {
    "status": "ok",
    "backend": "django",
    "database": "postgresql",
    "service": "associacao-julieta-barros"
  }
  ```

### `POST /api/auth/google-sync/` (alias: `POST /api/auth/sync/`)
Valida criptograficamente o `id_token` Google OAuth 2.0 no servidor, provisiona/atualiza `User` + `PerfilMembro` e retorna um par JWT assinado pelo Django (`SimpleJWT`).
- **Payload:**
  ```json
  {
    "id_token": "<JWT_ASSINADO_PELO_GOOGLE>",
    "first_name": "Clara",
    "last_name": "Ribeiro",
    "display_name": "Clara Ribeiro",
    "picture": "https://lh3.googleusercontent.com/..."
  }
  ```
- **Resposta `200 OK`:**
  ```json
  {
    "user": {
      "id": 14,
      "numericId": 14,
      "uid": "109876543210",
      "email": "clara@exemplo.org",
      "first_name": "Clara",
      "last_name": "Ribeiro",
      "display_name": "Clara Ribeiro",
      "picture": "https://lh3.googleusercontent.com/...",
      "role": "visitante",
      "cooperative_status": "ativo"
    },
    "role": "visitante",
    "access": "<SIMPLE_JWT_ACCESS_8H>",
    "refresh": "<SIMPLE_JWT_REFRESH_7D>"
  }
  ```

---

## 3. Catálogo Artesanal Rosa Mística (`/api/products/`)

### `GET /api/products/`
Lista peças artesanais respeitando visibilidade por papel:
- **Público / Visitante / Aprendiz:** apenas peças com `status = "publicado"`.
- **Produtor:** peças `"publicado"` + todas as peças de própria autoria (`em_revisao`, `ajuste_solicitado`, `rascunho`).
- **Gestor / Admin:** todas as peças reais cadastradas.
- **Resposta `200 OK`:**
  ```json
  [
    {
      "id": 1,
      "title": "Vaso de Barro Vermelho",
      "technique": "Cerâmica Tradicional",
      "description": "Modelado à mão no torno.",
      "image": "http://127.0.0.1:8000/media/produtos/peca_a1b2c3d4.png",
      "isAvailable": true,
      "stock": 2,
      "price": 85.5,
      "artist": "Maria Artesã",
      "artistPhoto": null,
      "ownerUid": "uid_maria",
      "ownerEmail": null,
      "status": "publicado",
      "adjustmentFeedback": null,
      "contactsCount": 4,
      "wishlistCount": 2,
      "isWishlisted": true,
      "isTraining": false,
      "sellerWhatsapp": "84999991234",
      "sellerAvailable": true,
      "createdAt": "2026-12-11T21:00:00-03:00",
      "updatedAt": "2026-12-11T21:10:00-03:00"
    }
  ]
  ```

### `POST /api/products/`
Cadastra nova peça e a insere automaticamente na fila `status = "em_revisao"`. Aceita imagem via `multipart/form-data` (`image` arquivo até 5 MB) ou JSON com Data URL (`data:image/...;base64,...`), convertida pelo servidor em arquivo físico verificado por `Pillow`.
- **Permissão:** `PRODUTOR`, `GESTOR` ou `ADMIN`
- **Payload JSON:**
  ```json
  {
    "title": "Vaso de Barro Vermelho",
    "technique": "Cerâmica Tradicional",
    "description": "Modelado à mão no torno.",
    "price": 85.5,
    "stock": 2,
    "isAvailable": true,
    "image": "data:image/webp;base64,..."
  }
  ```
- **Resposta `201 Created`:** `{ "product": { ... } }`

### `PATCH /api/products/<pk>/` e `DELETE /api/products/<pk>/`
- **Regras:** Produtor só altera/exclui peças próprias e recebe `400 Bad Request` caso a peça esteja `em_revisao`. Se editar conteúdo editorial de uma peça em `ajuste_solicitado`, ela retorna automaticamente para `em_revisao`.

### `POST /api/products/<pk>/approve/`
- **Permissão:** `GESTOR` ou `ADMIN`
- **Efeito:** Define `status = "publicado"`, limpa `feedback_ajuste` e registra `LogAuditoria`.

### `POST /api/products/<pk>/request-adjustment/`
- **Permissão:** `GESTOR` ou `ADMIN`
- **Payload:** `{ "reason": "Informar medidas aproximadas na descrição." }`
- **Efeito:** Define `status = "ajuste_solicitado"`, grava `feedback_ajuste` e registra `LogAuditoria`.

### `POST /api/products/<pk>/register-contact/`
- **Permissão:** Pública
- **Efeito:** Incrementa atomicamente `contatos_recebidos` em peças publicadas quando um visitante inicia atendimento via WhatsApp.

---

## 4. Lista de Desejos (Visitante ↔ Produtor)

### `GET /api/wishlist/`
Retorna os IDs das peças publicadas salvas pelo usuário autenticado.
- **Permissão:** Qualquer usuário autenticado
- **Resposta `200 OK`:**
  ```json
  {
    "success": true,
    "productIds": [12, 5, 1],
    "count": 3
  }
  ```

### `POST /api/products/<pk>/wishlist/` e `DELETE /api/products/<pk>/wishlist/`
Adiciona (`{"action": "add"}`), remove (`{"action": "remove"}` ou `DELETE`) ou alterna (`{"action": "toggle"}`) uma peça publicada na Lista de Desejos do usuário atual de forma idempotente.
- **Permissão:** Qualquer usuário autenticado
- **Resposta `200 OK`:**
  ```json
  {
    "success": true,
    "wishlisted": true,
    "wishlistCount": 4,
    "productIds": [12, 5, 1]
  }
  ```

### `GET /api/producer/wishlist-summary/`
Retorna a quantidade de desejos recebidos nas peças do produtor autenticado (ou de todo o catálogo para gestão quando `?mine=false`), agrupada por visitante sob anonimização LGPD.
- **Permissão:** `PRODUTOR`, `GESTOR` ou `ADMIN` (`403 Forbidden` para `VISITANTE`)
- **Resposta `200 OK`:**
  ```json
  {
    "success": true,
    "totalWishes": 3,
    "visitorsCount": 2,
    "byVisitor": [
      {
        "visitorId": "v_5",
        "visitorLabel": "João V.",
        "wishesCount": 2,
        "pieceTitles": ["Vaso de Barro", "Travessa Esmaltada"],
        "lastAddedAt": "11/12/2026 às 22:15"
      },
      {
        "visitorId": "v_9",
        "visitorLabel": "Clara R.",
        "wishesCount": 1,
        "pieceTitles": ["Vaso de Barro"],
        "lastAddedAt": "11/12/2026 às 22:18"
      }
    ]
  }
  ```

---

### `GET /api/analytics/o2o/`
Retorna os indicadores agregados do funil **O2O (Lista de Desejos × Procuras no WhatsApp)** agrupados por técnica artesanal e por peça publicada, apoiados pelas *Views* SQL `vw_indicadores_o2o_tecnica` e `vw_indicadores_o2o_peca` (`0005_indicadores_o2o_views.py`).
- **Permissão:** `PRODUTOR`, `GESTOR` ou `ADMIN` (`403 Forbidden` para `VISITANTE`)
- **Query Params:** `?scope=association` (padrão para Gestão/Admin; em Produtor restringe `topPieces` às peças próprias) ou `?scope=mine` (estritamente peças do usuário autenticado).
- **Resposta `200 OK`:**
  ```json
  {
    "success": true,
    "scope": "association",
    "sqlViews": ["vw_indicadores_o2o_tecnica", "vw_indicadores_o2o_peca"],
    "summary": {
      "totalPublishedPieces": 12,
      "totalWishes": 28,
      "totalWhatsappContacts": 19,
      "whatsappPerWishRatio": 0.68
    },
    "byTechnique": [
      {
        "technique": "Renda de Bilro",
        "piecesCount": 4,
        "availablePiecesCount": 3,
        "totalWishes": 14,
        "totalWhatsappContacts": 10,
        "whatsappPerWishRatio": 0.71,
        "totalEngagement": 24
      }
    ],
    "topPieces": [
      {
        "id": 1,
        "title": "Vaso de Barro Vermelho",
        "technique": "Cerâmica Tradicional",
        "artist": "Maria Artesã",
        "price": 85.5,
        "stock": 2,
        "isAvailable": true,
        "wishlistCount": 6,
        "contactsCount": 4,
        "totalEngagement": 10
      }
    ]
  }
  ```

---

## 5. Gestão de Membros, Contato WhatsApp, Agenda, Chamados e Auditoria

| Endpoint | Método | Permissão | Payload / Resposta Resumida |
| :--- | :---: | :--- | :--- |
| `/api/producer/wishlist-summary/` | `GET` | `PRODUTOR`, `GESTOR`, `ADMIN` | Resumo de desejos por visitante anonimizado (`?mine=true\|false`). |
| `/api/analytics/o2o/` | `GET` | `PRODUTOR`, `GESTOR`, `ADMIN` | Indicadores Agregados O2O (Desejos × WhatsApp) por técnica e por peça (`?scope=mine\|association`). |
| `/api/cooperative/members/` | `GET` | `GESTOR`, `ADMIN` | `{ "success": true, "members": [...] }` |
| `/api/cooperative/members/me/contact/` | `GET`, `PATCH` | `PRODUTOR`+ | `{ "whatsapp": "84999991234", "authorized": true, "receiveContactsNow": true }` |
| `/api/cooperative/members/<id_ou_email>/role/` | `PATCH` | `GESTOR`, `ADMIN` | `{ "role": "produtor", "status": "ativo", "actionLabel": "Promoção de Cargo" }` (`403` se `GESTOR` tentar conceder/alterar `adm`). |
| `/api/events/` | `GET`, `POST` | `GET` Público / `POST` Gestão | Lista eventos futuros (purga automaticamente no banco eventos cuja `data_hora` já passou) e cadastra novos eventos. |
| `/api/events/<pk>/` | `DELETE` | `GESTOR`, `ADMIN` | Remove manualmente evento da agenda relacional e das seções públicas sincronizadas (`200` / `204`). |
| `/api/announcements/` | `GET`, `POST` | `GET` Público / `POST` Gestão | Lista e publica avisos institucionais. |
| `/api/tickets/` | `GET`, `POST` | Membros (exceto Visitante) | Lista (filtrada por papel) e abre chamados de dúvidas ou suporte técnico. |
| `/api/tickets/<pk>/status/` | `PATCH` | `GESTOR`, `ADMIN` | `{ "status": "aberto" \| "fechado" }` |
| `/api/audit-logs/` | `GET` | `GESTOR`, `ADMIN` | `{ "success": true, "logs": [{ "id", "action", "details", "date", "user" }] }` |
| `/api/cooperative/store/` | `GET` | Pública (filtrada por RBAC) | Retorna seções públicas (`siteContent`, `publicEvents`, `events`, `announcements`) e restringe `trash`/`promotions` à gestão. |
| `/api/cooperative/store/<section>/` | `PUT` | `tickets`: Produtor+ / Demais: Gestão | `{ "data": ... }` — converte fotos Base64 de `siteContent` em arquivos reais em `/media/galeria/`. |
| `/api/produtos/` e `/api/eventos/` | `GET` | Pública | Endpoints retrocompatíveis em português filtrados por itens publicados/ativos. |
