# Gestor de Projetos e Ideias 🚀

> **Hub de Desenvolvimento Ágil, Central de Ideias, Kanban Dinâmico, Documentação Markdown & Mermaid e API REST v1 para Integração de Feedbacks.**

---

## 📌 Visão Geral

O **Gestor de Projetos e Ideias** é uma plataforma moderna concebida para centralizar iniciativas de software, hipóteses de produtos e tarefas em equipe. O sistema funciona tanto como ferramenta privada de organização pessoal quanto como um portal público de projetos, permitindo que aplicações externas enviem sugestões e reportes de bugs diretamente para o projeto correspondente via API REST.

---

## 🛠️ Stack Tecnológica

- **Frontend:** [React 18](https://react.dev/) + [Vite](https://vitejs.dev/) + [TypeScript](https://www.typescriptlang.org/)
- **Estilização:** Vanilla CSS customizado com Glassmorphism, variáveis HSL, micro-animações táteis e tipografia [Google Fonts (Inter & Outfit)](https://fonts.google.com/)
- **Diagramação:** [Mermaid.js](https://mermaid.js.org/) para renderização visual em tempo real (Arquitetura C4, Fluxogramas, Sequência, ERD)
- **Backend / API Pública:** [Netlify Serverless Functions](https://www.netlify.com/products/functions/) versionada em `/api/v1` + endpoints de persistência Cloud SQL
- **Banco de Dados & Auth:** [Google Cloud SQL](https://cloud.google.com/sql) (PostgreSQL), [Firebase](https://firebase.google.com/) (Auth, Realtime Database, Storage) com sincronização local criptografada e live sync
- **Ícones:** [Lucide React](https://lucide.dev/)
- **Testes:** [Vitest](https://vitest.dev/) (62+ testes automatizados) + [Testing Library](https://testing-library.com/)

---

## 💳 Integrações financeiras (Stripe, Hostinger, Netlify)

Em *Meu Perfil → Integrações financeiras* cada pessoa conecta os próprios serviços com tokens **somente leitura**; o dashboard (aba Financeiro) mostra os dados reais.

- **Stripe:** chave restrita (`rk_live_…`) com leitura de Saldo e Assinaturas → receita bruta/líquida por mês, taxas, reembolsos, MRR e saldo.
- **Hostinger:** token da API (hPanel → Conta → API) → assinaturas, preço de renovação, custo mensal e próxima cobrança.
- **Netlify:** token pessoal → plano, sites, colaboradores e minutos de build (a Netlify não expõe o valor da fatura pela API).
- **Firebase / Google Cloud:** sem API simples de custo (exige exportar o faturamento para o BigQuery); use a ficha técnica do projeto.

**Segurança:** o token é testado no provedor e guardado **cifrado** (AES-256-GCM, com o dono e o provedor como dado autenticado) na tabela `integration_credential`; ele nunca volta para o navegador (só os 4 últimos caracteres). A chave de criptografia vem de `INTEGRATIONS_SECRET` (recomendado, defina no Netlify) ou, se ausente, é derivada de `DATABASE_URL`; trocá-la invalida os tokens salvos (basta informá-los de novo). As rotas `/api/v1/integrations/*` exigem login de verdade (Firebase); token de API e `X-User-Id` não valem. Nada é consultado fora da aba Financeiro.

## ✅ Data de conclusão das atividades

Cada atividade guarda `concludedAt` (somente leitura): o servidor registra a data ao concluir, mantém enquanto estiver concluída (editar não muda) e apaga ao reabrir. Atividades já concluídas antes do campo existir receberam a última alteração como aproximação. O dashboard usa esse campo em "concluídas no período", no gráfico e no tempo até concluir (mediana e média).

## 🧾 Registro manual de custos e receitas

Na aba *Financeiro* do dashboard, para o que não tem API (Firebase/Google Cloud, domínios, assinaturas avulsas, receitas fora da Stripe). Cada lançamento tem tipo (custo/receita), descrição, ferramenta, valor, moeda, recorrência (mensal, anual ou avulso), primeira cobrança, término opcional e projeto opcional.

- **Totais:** custo e receita recorrentes por mês (anual ÷ 12; avulsos e encerrados não entram), resultado, gráfico dos últimos 12 meses (anual cobra no mês do aniversário, avulso no mês da data), custo por ferramenta e cobranças dos próximos 60 dias. Moedas nunca são somadas entre si.
- **Privacidade:** tabela `ledger_entry` no Neon (criada sozinha no primeiro uso). As rotas `/api/v1/ledger` exigem login Firebase verificado (token de API e `X-User-Id` não valem) e filtram sempre pelo dono, que vem do token. No modo demonstração os lançamentos ficam só no navegador, criptografados.
- **Sem contar em dobro:** não lance aqui o que já vem das integrações (Stripe, Hostinger).

## 🎨 Temas e cores

- **Claro, escuro ou automático** (segue o sistema operacional): cada pessoa escolhe em *Meu Perfil → Aparência* ou pelo botão sol/lua no menu. A escolha fica neste navegador; sem escolha vale o padrão definido pelo superusuário.
- **Cor de destaque** personalizável (presets ou qualquer `#RRGGBB`). `src/utils/color.ts` deriva sozinho, para cada tema, a cor do botão, do texto colorido e do texto sobre o botão, garantindo contraste (≥ 4,5:1 no texto; ≥ 3:1 do botão contra o fundo).
- **Tudo é token**: `src/index.css` define as cores só em `:root` (escuro) e `[data-theme="light"]`; classes utilitárias e componentes usam `var(--…)`. Não use hexadecimais/`rgba()` fixos no CSS (o teste `src/test/theme.test.ts` falha se aparecerem).
- O tema salvo é aplicado por um script em `index.html` antes da primeira pintura (sem "piscar").

## 🏛️ Arquitetura do Sistema

O sistema combina uma arquitetura híbrida que prioriza **tempo de resposta instantâneo (0ms)** no cliente, persistência relacional consistente via **Google Cloud SQL (PostgreSQL)** e sincronização multi-dispositivo em tempo real via **Firebase Realtime Database (WebSockets)**.

### 📊 Diagrama de Arquitetura Geral (C4 Containers / Flow)

```mermaid
graph TD
    subgraph Frontend ["Frontend (SPA React 18 + Vite)"]
        UI["Interface de Usuário (Kanban, Docs, Ideias, Dashboard)"]
        Domain["Camada de Domínio & Validação (SOLID)"]
        CryptoStorage["LocalStorage Criptografado (AES-GCM / Obfuscação)"]
        OfflineQueue["Fila de Sincronização Offline (gestao_offline_sync_queue)"]
        RTClient["Cliente RealtimeSync (WebSockets)"]
    end

    subgraph BackendGateway ["Camada de API / Serveless Gateway"]
        Netlify["Netlify Serverless Functions (/api/v1/...)"]
        ViteProxy["Vite Dev Proxy (/api/v1/cloudsql/...)"]
    end

    subgraph RelationalDB ["Google Cloud SQL (PostgreSQL)"]
        PGPool["Pool PostgreSQL (cloudSqlDb.ts)"]
        Tables["Tabelas: user, project, project_column, task, idea, doc, bug, suggestion"]
    end

    subgraph LiveSyncStorage ["Firebase Cloud Ecosystem"]
        RTDB["Firebase Realtime Database (/projects/:id)"]
        Auth["Firebase Authentication (Email, Google, Demo)"]
        Storage["Firebase Storage (Avatares, Screenshots de Bugs)"]
    end

    UI --> Domain
    Domain --> CryptoStorage
    Domain --> OfflineQueue
    Domain --> RTClient

    CryptoStorage -. fallback offline .- UI
    OfflineQueue --> Netlify
    OfflineQueue --> ViteProxy

    Netlify --> PGPool
    ViteProxy --> PGPool
    PGPool --> Tables

    RTClient <== WebSocket Live Sync ==> RTDB
    UI --> Auth
    UI --> Storage
```

---

## 📐 Regras de Negócio Fundamentais

### 1. 🛡️ Isolamento Multi-Projeto & Integridade Referencial de Colunas
- **Escopo Estrito:** Toda coluna (`ProjectColumn`) pertence estritamente a um projeto (`c.projectId`). Colunas homônimas em projetos distintos (ex.: "Backlog", "Em Execução") são completamente independentes.
- **De-duplicação Composta:** Chaves de mapeamento e de-duplicação utilizam a chave composta `${projectId}:${key || slugify(name)}`. Isso impede que colunas de projetos diferentes sofram merge acidental.
- **Identificadores com Prefixo do Projeto:** Novas colunas são geradas com IDs no padrão `col_${projectId}_${slugify(name)}_${randomSuffix}`.
- **Exclusão Atômica e Proteção de Foreign Key (`task_column_id_fkey`):**
  - Ao excluir uma coluna, se houver `fallbackColumnId`, todas as tarefas são migradas no PostgreSQL (`UPDATE task SET column_id = $1 WHERE column_id = $2 AND project_id = $3`) antes da remoção da coluna.
  - Se não houver fallback, as tarefas vinculadas são removidas de forma controlada (`DELETE FROM task WHERE column_id = $1 AND project_id = $2`), prevenindo violações de chave estrangeira.
  - Exclusão com escopo duplo: `DELETE FROM project_column WHERE id = $1 AND project_id = $2`.

### 2. ⚡ Conclusão Automática e Ciclo de Vida de Tarefas
- **Unificação via `isDoneColumn`:** A regra que identifica colunas de conclusão está centralizada em `src/utils/columnUtils.ts`. Uma coluna é considerada de conclusão se:
  1. Possuir a flag `autoComplete: true`; ou
  2. Possuir chave técnica `key === 'done'`; ou
  3. Seu nome contiver o termo `"conclu"` (case-insensitive, cobrindo "Concluído", "Concluídas", "Finalizado").
- **Transição Automática:** Ao arrastar um card para uma coluna concluída ou selecioná-la no modal de edição, o campo `concluded` da tarefa é automaticamente definido como `true`. Se for movida para uma coluna de trabalho em andamento, o status se ajusta de acordo.
- **Ordenação Contínua (`position`):** Ao reordenar ou mover tarefas entre colunas, as posições são recalculadas sequencialmente (0, 1, 2, ...), evitando colisões de posição.

### 3. 💡 Conversão de Ideias em Projetos
- Ideias percorrem os estágios: `NOVA` ➔ `EM_ANALISE` ➔ `VALIDADA` ➔ `CONVERTIDA` (ou `ARQUIVADA`).
- Ao acionar a ação **"Converter em Projeto"**:
  1. Um novo `Project` é criado herdando título, descrição, tecnologias e visibilidade da ideia.
  2. Colunas Kanban padrão são automaticamente inicializadas (`Backlog`, `Em Execução`, `Concluído`).
  3. Um documento de arquitetura Markdown é auto-gerado.
  4. A ideia é atualizada para o status `CONVERTIDA` e recebe o identificador `convertedProjectId`, garantindo rastreabilidade bidirecional.

### 4. 🔐 Permissões, RBAC e Acesso Super Usuário
- **Matriz de Permissões de Projeto:**
  - `OWNER`: Controle total (edição de configurações, exclusão do projeto, gerenciamento de membros).
  - `EDITOR`: Criação, alteração e movimentação de atividades, documentos e moderação de feedbacks.
  - `VIEWER`: Acesso somente leitura às tarefas, documentações e diagramas.
- **Super Usuário:** Administradores identificados com papel de Super Usuário possuem acesso ao painel `/admin/super-user`, permitindo definir o tema e a cor de destaque **padrão** do sistema, inspecionar saúde da infraestrutura e gerenciar permissões no banco relacional.

### 5. 🔒 Privacidade de Links e Campos Sigilosos
- Projetos privados ou compartilhados não expõem URLs sensíveis ou repositórios Git no portal público `/p/:slug`.
- Visualização de links externos e anexos restrita a membros autenticados com credenciais válidas.

---

## 🔄 Fluxogramas e Diagramas de Processos

### 📋 Fluxograma: Ciclo de Vida e Movimentação de Tarefas

```mermaid
flowchart TD
    Start([Início: Criar Tarefa]) --> Input[Preenchimento: Título, Descrição, Prioridade, Coluna]
    Input --> Validate{validateTaskData}
    Validate -- Inválido --> Error[Exibe Erro no Modal]
    Validate -- Válido --> CheckCol{isDoneColumn da Coluna?}
    CheckCol -- Sim --> SetDone[concluded = true]
    CheckCol -- Não --> SetPending[concluded = false]
    SetDone --> Persist[Persistir Tarefa no DB & Cache]
    SetPending --> Persist
    Persist --> Board[Exibição no Kanban]
    Board --> Drag[Usuário arrasta card para outra coluna]
    Drag --> Recheck{Destino é isDoneColumn?}
    Recheck -- Sim --> AutoComplete[Atualiza concluded = true]
    Recheck -- Não --> Maintain[Mantém ou restaura status ativo]
    AutoComplete --> Sync[Dispara Live Sync WebSockets]
    Maintain --> Sync
    Sync --> End([Fim do Ciclo])
```

### 🔁 Diagrama de Sequência: Persistência Híbrida e Live Sync

```mermaid
sequenceDiagram
    autonumber
    actor UserA as Usuário A (Navegador)
    participant UI as Kanban Board / SPA
    participant LocalCache as LocalStorage Criptografado
    participant API as Serverless API (PostgreSQL)
    participant RTDB as Firebase Realtime Database
    actor UserB as Usuário B (Outro Navegador)

    UserA->>UI: Move card para "Concluído"
    UI->>LocalCache: Grava estado local imediatamente (0ms)
    UI->>API: POST /api/v1/cloudsql/sync-task
    API->>API: Valida escopo e executa UPSERT relacional
    API-->>UI: Retorna confirmação de persistência (200 OK)
    UI->>RTDB: Emite evento WebSocket na sala /projects/:id
    RTDB-->>UserB: Notifica alteração em tempo real (<100ms)
    UserB->>UserB: Atualiza posição do card na tela instantaneamente
```

### 💡 Fluxograma: Conversão de Ideia em Projeto

```mermaid
flowchart LR
    Idea[Ideia Registrada] --> Analysis[Em Análise]
    Analysis --> Validated[Validada para Produção]
    Validated --> ConvertAction[Ação: Converter em Projeto]
    ConvertAction --> CreateProj[Cria Projeto com Slug Único]
    CreateProj --> CreateCols[Cria Colunas Padrão: Backlog, Em Execução, Concluído]
    CreateCols --> CreateDocs[Inicializa Documento Markdown Arquitetural]
    CreateDocs --> LinkBidirectional[Vincula convertedProjectId e status = CONVERTIDA]
    LinkBidirectional --> Redirect[Redireciona para /projects/:newId]
```

### 🗄️ Modelo Entidade-Relacionamento (ERD)

```mermaid
erDiagram
    USER ||--o{ PROJECT : "possui (owner)"
    PROJECT ||--|{ PROJECT_COLUMN : "possui colunas isoladas"
    PROJECT ||--o{ TASK : "contém tarefas"
    PROJECT_COLUMN ||--o{ TASK : "agrupa tarefas"
    PROJECT ||--o{ PROJECT_DOCUMENT : "armazena documentações"
    PROJECT ||--o{ SUGGESTION : "recebe sugestões externas"
    PROJECT ||--o{ BUG_REPORT : "recebe reportes de bugs"
    USER ||--o{ IDEA : "cadastra ideias"
    IDEA |o..o| PROJECT : "pode ser convertida em"

    USER {
        string id PK
        string name
        string email
        timestamp updated_at
    }

    PROJECT {
        string id PK
        string owner_id FK
        string name
        string slug UK
        string description
        string visibility
        string status
        jsonb technologies
        jsonb links
        timestamp created_at
        timestamp updated_at
    }

    PROJECT_COLUMN {
        string id PK
        string project_id FK
        string name
        string key
        int position
        string color
        boolean auto_complete
    }

    TASK {
        string id PK
        string project_id FK
        string column_id FK
        string title
        string description
        string priority
        int position
        boolean concluded
        date due_date
        string created_by_id FK
    }

    IDEA {
        string id PK
        string owner_id FK
        string title
        string description
        string status
        string converted_project_id FK
    }

    PROJECT_DOCUMENT {
        string id PK
        string project_id FK
        string title
        text content
        string type
        boolean is_public
    }

    SUGGESTION {
        string id PK
        string project_id FK
        string title
        string description
        string status
        string reporter_name
    }

    BUG_REPORT {
        string id PK
        string project_id FK
        string title
        string severity
        string status
        text steps_to_reproduce
        string screenshot_url
    }
```

---

## 🧼 Princípios de Clean Code e SOLID Aplicados

| Princípio | Aplicação Prática no Projeto |
| :--- | :--- |
| **Single Responsibility (SRP)** | Regras de validação isoladas em `validationUtils.ts`, regras de conclusão em `columnUtils.ts`, estilo e metadados de prioridades em `taskUtils.ts`, e persistência isolada em `dbService.ts` e `cloudSqlDb.ts`. |
| **Open / Closed (OCP)** | O sistema de badges (`PriorityBadge`, `StatusBadge`) e temas é facilmente extensível para novas prioridades ou estados sem modificar as telas que os consom. |
| **Liskov Substitution (LSP)** | As fontes de dados (Cloud SQL PostgreSQL, Realtime Database e LocalStorage criptografado) operam sob contratos de tipos estritos (`Project`, `Task`, `ProjectColumn`). |
| **Interface Segregation (ISP)** | Interfaces finas e especializadas em `src/types/index.ts` evitam que componentes dependam de propriedades desnecessárias. |
| **Dependency Inversion (DIP)** | Componentes visuais dependem de abstrações de serviço (`ColumnService`, `TaskService`) e utilitários de domínio, desacoplados dos drivers nativos do banco. |
| **DRY (Don't Repeat Yourself)** | Centralização da checagem de conclusão de coluna (`isDoneColumn`) antes duplicada em 10 arquivos distintos; componentes reutilizáveis de UI (`PriorityBadge`, `ModalHeader`). |

---

## ✨ Funcionalidades Principais

### 1. 📊 Dashboard Central
- Métricas em tempo real (Projetos Ativos, Ideias no Backlog, Taxa de Conclusão, Feedbacks Pendentes).
- Listagem dos projetos recentes com barra de progresso de atividades por coluna.
- Acesso rápido para criação de projetos e anotação de ideias.

### 1.1 🧭 Central de Projetos (`/portfolio`) e Central de Atividades (`/atividades`)
- **Central de Projetos:** todos os projetos numa tabela com status, última alteração (Gestor ou último commit do GitHub), pendências (atividades, bugs e sugestões em aberto), progresso, hospedagem e custo mensal. Abas de **Infraestrutura & custos** (por serviço, com totais) e **Tecnologias** (quais projetos usam cada uma).
- **Central de Atividades:** as atividades de todos os projetos em uma lista (filtros por projeto, situação e prioridade; agrupar por projeto/prioridade/etapa), com conclusão, troca de etapa, edição e criação sem sair da tela; abas de **Bugs & sugestões** e **Últimas alterações**.
- **Aba "Infra & Tecnologia"** em cada projeto (`/projects/:id?tab=tech`): categoria, URL de produção, onde está hospedado, itens de infraestrutura com custo mensal e certeza (**Confirmado / Estimado / A confirmar**), ferramentas e **nomes** das variáveis de ambiente (nunca valores). A ficha é interna e nunca sai na API pública.
- **Importar do GitHub:** o catálogo `src/data/projectCatalog.ts` (levantamento dos repositórios em 21/12/2026) cadastra os projetos que faltam (como **privados**), completa só os campos vazios dos existentes e cria as atividades validadas no código. É idempotente: rodar de novo não duplica nada.
- Persistência: colunas `repository` e `tech_profile` na tabela `project` (criadas automaticamente na primeira gravação, ou via `scripts/neon_schema.sql`).

### 2. 🗂️ Módulo de Projetos
- CRUD completo de projetos com slug URL amigável (`/projects/:id` e `/p/:slug`).
- Filtros dinâmicos por visibilidade (**Público**, **Privado**, **Compartilhado**), status (**Em Andamento**, **Planejamento**, **Pausado**, **Concluído**, **Arquivado**) e tecnologias.
- Vínculo direto com repositórios Git (**GitHub**: url, branch principal, owner e repositório).
- Controle granular de membros e permissões (**Owner**, **Editor**, **Viewer**).

### 3. 📋 Kanban Dinâmico e Interativo
- Colunas isoladas por projeto com integridade referencial estrita.
- Colunas padrão (**Backlog**, **Em Execução**, **Concluído**) + criação de colunas personalizadas com seletor de cores e flag `autoComplete`.
- Remoção segura com remanejamento ou limpeza automática de atividades no Cloud SQL e Realtime Database.
- **Drag-and-Drop suave** entre colunas e reordenação interna.
- Atividades com título, descrição detalhada, prioridade com badge dedicado (**Baixa**, **Média**, **Alta**, **Urgente**), prazo de entrega e autor.
- Filtros instantâneos por texto de busca e prioridade.

### 4. 💡 Módulo de Ideias & Backlog
- Gestão de ideias em estágios: `NOVA`, `EM_ANALISE`, `VALIDADA`, `ARQUIVADA` e `CONVERTIDA`.
- Ação **"Converter em Projeto"**: cria um novo projeto com quadro Kanban e documentação preservando o histórico e vínculo bidirecional.

### 5. 📖 Documentação & Diagramas Mermaid
- Editor e visualizador Markdown com suporte a cabeçalhos, listas, blocos de código e alertas.
- Suporte a **diagramas Mermaid** interativos com templates prontos (Arquitetura Web, Fluxogramas, Diagramas de Sequência e Modelos ERD) e exportação em SVG.

### 6. 🌐 Portal Público & Feedbacks
- Página pública sem necessidade de login (`/p/:slug`) com visão geral, roadmap, documentação e diagramas públicos.
- Formulário público para **Sugestões** da comunidade (`/p/:slug/sugerir`).
- Formulário público para **Reporte de Bugs** (`/p/:slug/reportar-bug`) com anexo de imagens e detalhes de reprodução.
- Painel de moderação para o proprietário: aceitar, rejeitar, resolver ou transformar em atividade prioritária no Kanban com um clique.

### 7. ⚡ API Pública REST v1
Endpoints documentados e com rate limiting (60 req/min), CORS aberto e respostas JSON padronizadas:
- `GET /api/v1/projects/:slug` — Obter dados públicos de um projeto.
- `GET /api/v1/projects/:slug/suggestions` — Listar sugestões públicas.
- `POST /api/v1/projects/:slug/suggestions` — Enviar sugestão externa.
- `GET /api/v1/projects/:slug/bugs` — Listar reportes de bugs.
- `POST /api/v1/projects/:slug/bugs` — Enviar reporte de bug com anexo.
- `GET /api/v1/projects/:slug/docs` — Obter documentação pública.
- Documentação interativa e playground cURL acessível em `/docs/api`.

---

## 🚀 Como Executar Localmente

### Pré-requisitos
- [Node.js](https://nodejs.org/) v18+ ou v20+
- npm v10+

### Instalação e Execução

```bash
# 1. Clonar o repositório
git clone https://github.com/victor-reghini/Gestao-de-Projetos.git
cd Gestao-de-Projetos

# 2. Instalar dependências
npm install

# 3. Executar o servidor de desenvolvimento
npm run dev
```

Acesse no navegador: **`http://localhost:3000`**

### Executando os Testes Automatizados

```bash
# Executar suíte de testes Vitest
npm run test
```

### Build de Produção

```bash
# Validar tipagem TypeScript e gerar bundle otimizado
npm run build
```

---

## 🌐 Deploy na Netlify

O repositório já está configurado com `netlify.toml` pronto para deploy contínuo:

1. Conecte o repositório no dashboard da [Netlify](https://app.netlify.com/).
2. A Netlify executará automaticamente o comando `npm run build` e publicará a pasta `dist`.
3. As funções da API pública serão automaticamente publicadas a partir de `netlify/functions`.

---

## 📄 Licença

Distribuído sob a licença MIT. Consulte `LICENSE` para obter mais informações.

## Textos sensíveis

Qualquer campo de texto (descrição de atividade, projeto ou ideia, nota de resolução…) aceita trechos que só **você e os membros do projeto** veem:

```
:::sensivel
usuário: admin
senha: …
:::

ou, dentro de uma frase: [[sensivel: valor]]
```

No editor, selecione o texto e clique em **🔒 Sensível**. Visitantes e usuários sem vínculo com o projeto **nunca recebem** esses trechos: a API os remove da resposta (bloco sem `:::` de fechamento esconde até o fim do texto). Não é criptografia — o texto fica em claro no banco; serve para não expor dados em páginas públicas.

A API identifica quem está logado por um **ID token do Firebase verificado no servidor** (`X-Firebase-Token`) ou pelo token de API. O cabeçalho `X-User-Id` **não** libera nada. Para isso, defina no Netlify (Site settings → Environment variables) a variável `FIREBASE_PROJECT_ID` com o ID do projeto Firebase (o mesmo de `VITE_FIREBASE_PROJECT_ID`). Sem ela, os trechos sensíveis ficam ocultos para todos.

## Anexos nas atividades

No modal da atividade, **Anexar** (ou arrastar arquivos) envia para o Firebase Storage em `attachments/{projetoId}/…` (até 25 MB por arquivo, 20 por atividade; exige login — não funciona no modo demonstração). Prévia no próprio modal para imagens, vídeo, áudio e PDF; outros formatos têm "Abrir / baixar". SVG não é pré-visualizado (pode conter script). Os links dos anexos só são devolvidos pela API a dono/membros do projeto; só links https do Firebase Storage são aceitos. A coluna `attachments` (JSONB) da tabela `task` é criada automaticamente.

## Perfil público

`/u/:idDoUsuario` mostra nome, foto e **apenas** os projetos (não arquivados) e ideias marcados como **públicos**, sem textos sensíveis. API: `GET /api/v1/users/:id/public`. Nunca expõe e-mail, membros ou dados privados; usuário inexistente e usuário sem nada público recebem o mesmo 404. O link aparece na página pública de cada projeto ("por … · ver perfil") e em Perfil → "Ver meu perfil".

## Segurança da API (identidade verificada)

Quem chama a API é identificado **somente** por:

- `X-Firebase-Token`: ID token do Firebase, com assinatura, projeto e validade conferidos no servidor (precisa de `FIREBASE_PROJECT_ID` no Netlify); ou
- `Authorization: Bearer gp_…` / `X-Api-Token`: token de API do usuário.

`X-User-Id`, `userId` na URL e `requestingUserId` no corpo **são ignorados** (o uid de uma pessoa aparece em dados públicos, então não é segredo).

| Rota | Sem login / forjado | Logado |
|---|---|---|
| Escritas (`/api/v1/cloudsql/sync-*`, `delete-*`, `sync-all`, `sync-user`, `system-settings`) | `401` | só no que o usuário tem permissão (dono, membro com edição, superusuário) |
| Leituras (`/api/v1/cloudsql/*`, `/api/v1/projects…`) | só projetos **públicos**, sem membros, ficha técnica nem links privados; e-mail de quem enviou sugestão/bug oculto | o que é dele ou dos projetos de que participa |
| `/api/v1/user/api-token` | `401` | só o próprio token (e só com login do Firebase) |
| Envio de sugestão/bug | aberto a visitantes em projetos não privados (só cria; autoria e status não são escolhidos pelo remetente) | idem; a equipe do projeto também altera o status |

- Os tokens de demonstração `gp_live_demo_token_123` e `gp_test_*` só funcionam **sem banco** (dev/testes); com o Neon configurado são ignorados.
- E-mail só dá poder (superusuário) quando o Firebase o marcou como **verificado**.
- O modo demonstração do site continua local: sem login, as gravações no servidor são recusadas e os dados ficam no navegador.
- Teste contra Postgres real (descartável): `ALLOW_LIVE_DB_TESTS=true DATABASE_URL=… npx vitest run src/test/db-identity.live.test.ts`.
