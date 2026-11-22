# Associação Julieta Barros — Vitrine Digital e Gestão Comunitária

[English Version](documents/READMEENG.MD)

Aplicação web moderna (Frontend SPA) desenvolvida para a **Associação Julieta Barros** e o **Departamento de Vendas Rosa Mística**, localizada na Zona Norte de Natal/RN.

O projeto foi concebido para atender cooperativas locais de artesanato sob o modelo **O2O (Online-to-Offline)**, priorizando acessibilidade para pessoas idosas, usabilidade objetiva e conformidade estrita com a **LGPD** (Lei Geral de Proteção de Dados).

# imagens da interface em MVP
![Preview do site](documents/img/preview.png)

# tela login e demonstração de cargos disponíveis 
![Tela de acesso](documents/img/acess.png)

---

## Sumário

- [Visão Geral](#visão-geral)
- [Tecnologias Utilizadas](#tecnologias-utilizadas)
- [Arquitetura e Conformidade](#arquitetura-e-conformidade)
- [Uso de Inteligência Artificial e Sustentabilidade](#uso-de-inteligência-artificial-e-sustentabilidade)
- [Etapas do Projeto](#etapas-do-projeto)
- [Como Executar Localmente](#como-executar-localmente)
- [Scripts Disponíveis](#scripts-disponíveis)
- [Acessibilidade e Usabilidade](#acessibilidade-e-usabilidade)
- [Autor](#autor)

---

## Visão Geral

A solução oferece uma vitrine digital para valorização de peças artesanais e divulgação de cursos e oficinas comunitárias. A negociação ocorre no meio físico ou por canal direto via WhatsApp, evitando a sobrecarga de cobrança online intermediada e reduzindo a exposição de dados de compradores.

---

## Tecnologias Utilizadas

### Frontend
- React 19
- TypeScript
- Vite 6
- Tailwind CSS v4
- React Router v7
- Lucide React
- Framer Motion
- Vite PWA (Service Worker customizado e operação offline)

### Backend e Persistência (Arquitetura Planejada)
- Python com Django e Django REST Framework
- PostgreSQL (Banco de dados relacional oficial)
- Autenticação via OAuth2 (Firebase Auth) / JWT e sessões com controle de acesso baseado em funções (RBAC)

---

## Arquitetura e Conformidade

- **Desacoplamento Estrito:** O frontend é 100% estático e independente, comunicando-se exclusivamente por requisições HTTP REST em formato JSON.
- **LGPD by Design:** Não há coleta ou armazenamento de dados sensíveis de visitantes na camada pública.
- **Persistência Relacional:** A estrutura de dados (artesãos, peças, técnicas, categorias e agenda de eventos) adota o modelo relacional via PostgreSQL, garantindo integridade referencial, consultas previsíveis e baixo custo operacional sob alta demanda.

---

## Uso de Inteligência Artificial e Sustentabilidade

- **Apoio de Inteligência Artificial:** Ferramentas de IA foram empregadas no suporte à prototipagem de interface (UI/UX), desenho de recursos de acessibilidade para a terceira idade, refinamento dos fluxos O2O e estruturação modular dos componentes em React.
- **Gestão de Riscos de Ausência de Manutenção:** Projetos comunitários frequentemente enfrentam períodos prolongados sem equipe técnica dedicada para manutenção continuada. As escolhas arquiteturais foram norteadas expressamente para mitigar esse risco:
  - Adoção de padrões abertos da web, eliminando dependências de plataformas proprietárias fechadas que poderiam descontinuar serviços ou instituir cobranças imprevistas.
  - A migração definitiva para PostgreSQL e Django fundamenta-se na maturidade de mais de duas decadas, estabilidade e vasta documentação dessas tecnologias, permitindo que futuros desenvolvedores ou voluntários assumam o código sem barreiras proprietárias.
  - O frontend desacoplado garante que a vitrine publica continue estável, leve e operacional mesmo em eventuais indisponibilidades ou manutenções do servidor de backend.
- **Vida Útil e Resiliência:** A arquitetura prioriza longevidade operacional, facilidade de geração de cópias de segurança (*backups*) e baixo custo de hospedagem, assegurando que o projeto permaneça útil à comunidade por muitos anos com intervenção mínima.

---

## Etapas do Projeto

### Etapa 1: Interface do Usuário e Experiência (Concluída)
- [x] Prototipagem da identidade visual e fluxo Mobile-First.
- [x] Vitrine responsiva de produtos com indicação de status (Disponível/Vendido).
- [x] Modais informativos para contato direto via WhatsApp institucional ou do artesão.
- [x] Agenda pública de eventos e oficinas comunitárias.
- [x] Painel de gestão com interfaces segmentadas por papel (Produtor, Gestor e Administrador) e ambiente de treinamento (*Sandbox*).
- [x] Recursos avançados de acessibilidade (ajuste de fonte, alto contraste e sintetizador de voz).
- [x] Modo PWA com cache offline de produtos e páginas essenciais.

### Etapa 2: Implementação do Backend e Banco de Dados (Fase Atual)
- [ ] Construção da API REST com Django e Django REST Framework em Python.
- [ ] Configuração e modelagem de tabelas no PostgreSQL:
  - Modelos de Usuários e Perfis com RBAC (Administrador, Gestor, Produtor/Artesão).
  - Catálogo de Produtos e Técnicas Artesanais.
  - Agenda de Cursos, Oficinas e Eventos do Espaço Comunitário.
  - Módulo de Auditoria e Logs de Ações Administrativas.
- [ ] Autenticação segura via tokens JWT e endpoints de sincronização de perfil.
- [ ] Ativação do painel Django Admin para controle operacional interno da diretoria.
- [ ] Configuração de armazenamento seguro para imagens e mídias das peças.

### Etapa 3: Integração de Produção e Publicação
- [ ] Conexão direta dos serviços do frontend (`src/services/djangoApi.ts`) com o backend Django.
- [ ] Homologação dos fluxos de aprovação de catálogo e atualização de status.
- [ ] Implantação em ambiente de produção com servidor PostgreSQL dedicado.
- [ ] Automação de backup contínuo e monitoramento de saúde via `/api/health`.

---

## Como Executar Localmente

### Pré-requisitos
- Node.js (versão 18 ou superior)
- npm ou gerenciador de pacotes equivalente

### Procedimento

1. Instale as dependências do projeto:
   ```bash
   npm install
