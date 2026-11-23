# Backend — Artesanato e Espaço Julieta Barros

API RESTful e núcleo administrativo responsável pela persistência de dados, controle de acesso baseado em papéis (RBAC) e exposição do catálogo artesanal e agenda de eventos da **Associação Julieta Barros**.

> **Status Atual (Branch `BACKEND`):** Estrutura base e camada de leitura (`GET`) concluídas e validadas localmente com PostgreSQL. Próxima etapa: integração com o Frontend (React/Vite) e autenticação social via Google OAuth 2.0.

---

## 1. Stack Tecnológica

* **Linguagem & Framework:** Python 3 + Django 6.1.3
* **API REST:** Django REST Framework (DRF) 3.18.3
* **Banco de Dados:** PostgreSQL 19 (`julieta_db` via `psycopg2-binary`)
* **Segurança & Configuração:** `django-cors-headers` 4.9.0 e `python-dotenv` 1.2.4
* **Processamento de Mídia:** `Pillow` 13.0.0 (validação e armazenamento local de imagens)

---

## 2. Arquitetura e Estrutura de Diretórios

```text
BACKEND/
├── associacao/                  # App principal de domínio da associação
│   ├── migrations/              # Histórico de versionamento do banco (0001, 0002)
│   ├── admin.py                 # Configuração do painel administrativo Django
│   ├── models.py                # Entidades, RBAC e validadores de mídia
│   ├── serializers.py           # Serialização Python <-> JSON (DRF)
│   ├── urls.py                  # Roteamento interno da API (/produtos/, /eventos/)
│   └── views.py                 # ViewSets de leitura pública
├── core/                        # Configurações globais do projeto Django
│   ├── settings.py              # Variáveis de ambiente, PostgreSQL, CORS e MEDIA
│   └── urls.py                  # Roteador raiz (/admin/, /api/, /media/)
├── media/                       # Diretório local de uploads (ignorado pelo Git)
├── .env                         # Credenciais locais (ignorado pelo Git)
├── manage.py                    # Utilitário CLI do Django
└── requirements.txt             # Dependências pinadas do ambiente virtual