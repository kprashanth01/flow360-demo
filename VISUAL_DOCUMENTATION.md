# Flow360 Visual Documentation

This document explains Flow360 visually. It complements `ONBOARDING_GUIDE.md` and `RUN_PLANNER_REQUEST_TRACE.md`.

Legend used across diagrams:

- **User/UI**: browser-facing interaction.
- **Frontend**: Next.js and React code under `frontend/`.
- **Backend**: FastAPI and Python code under `backend/`.
- **AI**: LLMs, embeddings, retrieval, and agent workflow.
- **Data**: Supabase, Postgres tables, pgvector, mock data, or in-memory fallback.
- **External**: services outside this repository.

## 1. System Architecture

### 1.1 Overall Project Architecture

Flow360 is a full-stack decision intelligence platform. The user interacts with a Next.js dashboard, which calls a FastAPI backend. The backend runs an agent workflow, retrieves evidence, calls AI services, stores results, and returns recommendations.

```mermaid
flowchart TD
  subgraph UserLayer["User Layer"]
    U["Business User / Account Manager"]
  end

  subgraph Frontend["Frontend - Next.js App"]
    Landing["Landing Page: /"]
    Dashboard["Operator Dashboard: /app"]
    APIClient["frontend/src/lib/api.ts"]
    FallbackUI["Frontend Demo Fallback Data"]
  end

  subgraph Backend["Backend - FastAPI"]
    Routes["backend/app/main.py Routes"]
    Workflow["Flow360Workflow"]
    Store["PlatformStore"]
    Retriever["EnterpriseRetriever"]
    Config["Settings / Environment Config"]
  end

  subgraph AI["AI Components"]
    Planner["Planner Agent"]
    Ingestion["Ingestion Agent"]
    Retrieval["Retrieval Agent"]
    Analyst["Business Analyst Agent"]
    Recommender["Recommendation Agent"]
    MemoryAgent["Memory Agent"]
    Groq["Groq LLM API"]
    Ollama["Ollama Embeddings"]
  end

  subgraph Data["Data Layer"]
    Supabase["Supabase Postgres"]
    PgVector["pgvector document_chunks.embedding"]
    MemoryCards["memory_cards"]
    Recommendations["recommendations"]
    AgentRuns["agent_runs"]
    InMemory["In-memory fallback store"]
    MockDocs["data/mock_docs + demo_data.py"]
  end

  U --> Landing
  U --> Dashboard
  Dashboard --> APIClient
  APIClient --> Routes
  APIClient -. backend unavailable .-> FallbackUI
  Routes --> Workflow
  Routes --> Store
  Workflow --> Planner
  Planner --> Ingestion
  Planner --> Retrieval
  Planner --> Analyst
  Planner --> Recommender
  Planner --> MemoryAgent
  Ingestion --> Store
  Retrieval --> Retriever
  Retriever --> Store
  Analyst --> Groq
  Recommender --> Groq
  Store --> Ollama
  Store --> Supabase
  Store --> InMemory
  Store --> MockDocs
  Supabase --> PgVector
  Supabase --> MemoryCards
  Supabase --> Recommendations
  Supabase --> AgentRuns
```

### 1.2 Frontend Architecture

The frontend has two main pages: a landing page and the dashboard. The dashboard is the important application surface.

```mermaid
flowchart TD
  AppRouter["Next.js App Router"]
  RootLayout["src/app/layout.tsx"]
  LandingPage["src/app/page.tsx - Landing"]
  AppPage["src/app/app/page.tsx - Dashboard Route"]
  Dashboard["src/components/flow-dashboard.tsx"]
  API["src/lib/api.ts"]
  Types["src/lib/types.ts"]
  DemoData["src/lib/demo-data.ts"]
  CSS["src/app/globals.css"]
  Icons["lucide-react"]
  Charts["Recharts"]

  AppRouter --> RootLayout
  RootLayout --> LandingPage
  RootLayout --> AppPage
  AppPage --> Dashboard
  LandingPage --> CSS
  Dashboard --> API
  Dashboard --> Types
  Dashboard --> DemoData
  Dashboard --> CSS
  Dashboard --> Icons
  Dashboard --> Charts
  API --> Types
  API --> DemoData
```

### 1.3 Backend Architecture

The backend is layered: HTTP routes are thin, workflow orchestration is separate, and infrastructure concerns live in services.

```mermaid
flowchart TD
  Main["backend/app/main.py"]
  Models["backend/app/models.py"]
  Config["backend/app/config.py"]
  DemoData["backend/app/demo_data.py"]

  subgraph Routes["FastAPI Route Layer"]
    Health["GET /health"]
    DemoState["GET /demo/state"]
    IngestText["POST /ingest/text"]
    IngestDemo["POST /ingest/demo"]
    IngestUpload["POST /ingest/upload"]
    AgentRun["POST /agent/run"]
    GetRun["GET /agent/runs/{run_id}"]
    ListRecommendations["GET /recommendations"]
    Review["POST /recommendations/{id}/review"]
    GetMemory["GET /memory/{entity_type}/{entity_id}"]
    QueryMemory["POST /memory/query"]
  end

  subgraph WorkflowLayer["Workflow Layer"]
    Workflow["agents/workflow.py: Flow360Workflow"]
    Planner["Planner Node"]
    Ingestion["Ingestion Node"]
    Retrieval["Retrieval Node"]
    Analysis["Analysis Node"]
    Recommendation["Recommendation Node"]
    Memory["Memory Node"]
  end

  subgraph Services["Service Layer"]
    Store["services/store.py: PlatformStore"]
    Retriever["services/retrieval.py: EnterpriseRetriever"]
    Embeddings["services/embeddings.py: EmbeddingService"]
    Groq["services/groq_client.py: GroqRouter"]
    Chunker["services/llamaindex_adapter.py: chunk_text"]
  end

  Main --> Config
  Main --> Models
  Main --> DemoData
  Main --> Routes
  Routes --> Workflow
  Routes --> Store
  Workflow --> Planner
  Planner --> Ingestion
  Planner --> Retrieval
  Planner --> Analysis
  Planner --> Recommendation
  Planner --> Memory
  Ingestion --> Store
  Retrieval --> Retriever
  Retriever --> Store
  Analysis --> Groq
  Recommendation --> Groq
  Store --> Embeddings
  Store --> Chunker
```

### 1.4 Database, AI, External Services, And User Interactions

```mermaid
flowchart LR
  User["User"]
  Browser["Browser"]
  Next["Next.js Frontend"]
  FastAPI["FastAPI Backend"]

  subgraph External["External Services"]
    GroqAPI["Groq API - Llama models"]
    OllamaLocal["Ollama Local API"]
    SupabaseCloud["Supabase Cloud"]
  end

  subgraph SupabaseParts["Supabase Parts"]
    Postgres["Postgres tables"]
    Vector["pgvector similarity search"]
    Storage["Storage bucket: documents"]
    RPC["RPC: match_document_chunks"]
  end

  User --> Browser
  Browser --> Next
  Next --> FastAPI
  FastAPI --> GroqAPI
  FastAPI --> OllamaLocal
  FastAPI --> SupabaseCloud
  SupabaseCloud --> Postgres
  SupabaseCloud --> Vector
  SupabaseCloud --> Storage
  SupabaseCloud --> RPC
```

## 2. Folder Structure Tree

### 2.1 Complete Project Tree

```text
flow360-main/
|-- .gitignore
|-- FEATURES.md
|-- ONBOARDING_GUIDE.md
|-- README.md
|-- RUN_PLANNER_REQUEST_TRACE.md
|-- VISUAL_DOCUMENTATION.md
|-- backend/
|   |-- .env.example
|   |-- requirements.txt
|   `-- app/
|       |-- __init__.py
|       |-- config.py
|       |-- demo_data.py
|       |-- main.py
|       |-- models.py
|       |-- agents/
|       |   |-- __init__.py
|       |   `-- workflow.py
|       `-- services/
|           |-- __init__.py
|           |-- embeddings.py
|           |-- groq_client.py
|           |-- llamaindex_adapter.py
|           |-- retrieval.py
|           `-- store.py
|-- data/
|   `-- mock_docs/
|       |-- candidate_shortlist.csv
|       |-- cfo_email_thread.md
|       |-- competitor_intelligence.md
|       |-- credentialing_checklist.md
|       |-- crm_account_history.md
|       |-- epic_analyst_shortlist.csv
|       |-- may_sla_incident_rca.md
|       |-- northstar_meeting_transcript.md
|       |-- rate_card_policy.md
|       |-- renewal_risk_notes.md
|       |-- replacement_guarantee_policy.md
|       |-- staffing_escalation_playbook.md
|       `-- stakeholder_map.md
|-- docs/
|   |-- architecture_walkthrough.md
|   |-- demo_script.md
|   |-- flow360-explainer.html
|   |-- setup.md
|   `-- screenshots/
|       |-- dashboard-full.png
|       |-- dashboard.png
|       |-- landing.png
|       |-- mobile-dashboard.png
|       `-- mobile-landing.png
|-- frontend/
|   |-- .env.example
|   |-- .gitignore
|   |-- README.md
|   |-- eslint.config.mjs
|   |-- next.config.ts
|   |-- package-lock.json
|   |-- package.json
|   |-- postcss.config.mjs
|   |-- tsconfig.json
|   |-- public/
|   |   |-- file.svg
|   |   |-- globe.svg
|   |   |-- next.svg
|   |   |-- vercel.svg
|   |   `-- window.svg
|   `-- src/
|       |-- app/
|       |   |-- favicon.ico
|       |   |-- globals.css
|       |   |-- layout.tsx
|       |   |-- page.tsx
|       |   `-- app/
|       |       `-- page.tsx
|       |-- components/
|       |   `-- flow-dashboard.tsx
|       `-- lib/
|           |-- api.ts
|           |-- demo-data.ts
|           `-- types.ts
`-- supabase/
    `-- sql/
        |-- 001_extensions.sql
        |-- 002_schema.sql
        |-- 003_vector_search.sql
        `-- 004_seed_data.sql
```

### 2.2 Folder And File Explanation Map

```mermaid
mindmap
  root((Flow360))
    Root Docs
      README.md["Setup + architecture + endpoints"]
      FEATURES.md["Feature list mapped to hackathon"]
      ONBOARDING_GUIDE.md["Deep conceptual guide"]
      RUN_PLANNER_REQUEST_TRACE.md["Detailed Run Planner trace"]
      VISUAL_DOCUMENTATION.md["Diagram-heavy guide"]
    backend
      main.py["FastAPI app + routes"]
      config.py["Environment settings"]
      models.py["Pydantic request/response models"]
      demo_data.py["Seed demo account/docs/memory"]
      agents
        workflow.py["Planner-led LangGraph workflow"]
      services
        store.py["Supabase/in-memory repository"]
        retrieval.py["Retrieval facade"]
        embeddings.py["Ollama/hash embeddings"]
        groq_client.py["Groq LLM adapter"]
        llamaindex_adapter.py["Chunking helper"]
    frontend
      app
        layout.tsx["Root layout and metadata"]
        page.tsx["Landing page"]
        app/page.tsx["Dashboard route"]
        globals.css["Global Tailwind + custom CSS"]
      components
        flow-dashboard.tsx["Main operator dashboard"]
      lib
        api.ts["Frontend API gateway"]
        demo-data.ts["Frontend fallback state"]
        types.ts["TypeScript data contracts"]
    supabase
      sql
        extensions["pgvector + storage bucket"]
        schema["Tables/indexes"]
        vector_search["match_document_chunks RPC"]
        seed_data["Demo seed rows"]
    data
      mock_docs["Mock enterprise knowledge sources"]
    docs
      screenshots["Generated UI screenshots"]
      walkthroughs["Setup/demo/architecture docs"]
```

### 2.3 Important File Responsibilities

| Area | File | Role |
| --- | --- | --- |
| Backend entry | `backend/app/main.py` | Creates app, wires services, declares API routes |
| Backend config | `backend/app/config.py` | Reads `.env`, normalizes keys, exposes `Settings` |
| Backend contracts | `backend/app/models.py` | Pydantic schemas used by routes and workflow |
| Workflow | `backend/app/agents/workflow.py` | Planner, ingestion, retrieval, analysis, recommendation, memory nodes |
| Store | `backend/app/services/store.py` | Documents, chunks, retrieval, runs, recommendations, feedback, memory |
| LLM | `backend/app/services/groq_client.py` | Groq calls, API key rotation, JSON parsing |
| Embeddings | `backend/app/services/embeddings.py` | Ollama embeddings and deterministic fallback |
| Chunking | `backend/app/services/llamaindex_adapter.py` | LlamaIndex sentence splitting or local fallback splitter |
| Frontend route | `frontend/src/app/page.tsx` | Landing page |
| Frontend route | `frontend/src/app/app/page.tsx` | Dashboard page wrapper |
| Dashboard | `frontend/src/components/flow-dashboard.tsx` | Main UI, state, interactions, charts, memory graph |
| Frontend API | `frontend/src/lib/api.ts` | Calls backend and returns fallback data on failure |
| Frontend types | `frontend/src/lib/types.ts` | TypeScript contracts matching backend models |
| Supabase schema | `supabase/sql/002_schema.sql` | Tables, constraints, indexes |
| Vector search | `supabase/sql/003_vector_search.sql` | SQL RPC for pgvector retrieval |

## 3. Request Flow

### 3.1 Common Action: Run Planner

This is the most important workflow. It starts with a click and ends with displayed recommendations.

```mermaid
flowchart LR
  User["User clicks Run Planner"]
  Handler["handleRunPlanner"]
  APIClient["runPlanner in api.ts"]
  Fetch["fetch POST /agent/run"]
  Route["FastAPI run_agent"]
  Workflow["Flow360Workflow.run"]
  Ingest["Ingest interaction"]
  Retrieve["Retrieve evidence"]
  Analyze["Analyze risk/opportunity"]
  Recommend["Generate recommendations"]
  Persist["Save run + recommendations"]
  Response["AgentRunResult JSON"]
  State["React setRun + setSelected"]
  UI["Recommendation Inbox + Detail Panel"]

  User --> Handler --> APIClient --> Fetch --> Route --> Workflow
  Workflow --> Ingest --> Retrieve --> Analyze --> Recommend --> Persist --> Response
  Response --> State --> UI
```

### 3.2 Request Flow With Data Stores And AI

```mermaid
sequenceDiagram
  autonumber
  actor User
  participant UI as FlowDashboard
  participant API as frontend/src/lib/api.ts
  participant FastAPI as backend/app/main.py
  participant Workflow as Flow360Workflow
  participant Store as PlatformStore
  participant Ollama as Ollama Embeddings
  participant Supabase as Supabase pgvector
  participant Groq as Groq LLM

  User->>UI: Click Run Planner
  UI->>API: runPlanner(interaction)
  API->>FastAPI: POST /agent/run
  FastAPI->>Workflow: run(AgentRunRequest)
  Workflow->>Store: ingest_text(interaction)
  Store->>Ollama: embed(chunks)
  Ollama-->>Store: vectors
  Store->>Supabase: upsert documents + chunks
  Workflow->>Store: retrieve_context(query)
  Store->>Ollama: embed(query)
  Store->>Supabase: match_document_chunks(vector)
  Supabase-->>Store: matching chunks
  Store-->>Workflow: Evidence[]
  Workflow->>Groq: complete_json(analysis prompt)
  Groq-->>Workflow: analysis JSON
  Workflow->>Groq: complete_json(recommendation prompt)
  Groq-->>Workflow: recommendation JSON
  Workflow->>Store: save_run + save_recommendations
  Workflow-->>FastAPI: AgentRunResult
  FastAPI-->>API: JSON response
  API-->>UI: AgentRunResult
  UI->>UI: setRun, setSelected, render
```

## 4. Application Startup Flow

### 4.1 Backend Startup

The backend is ready after Uvicorn imports `app.main`, constructs services, and registers routes.

```mermaid
flowchart TD
  Cmd["uvicorn app.main:app --reload --app-dir backend --port 8000"]
  Import["Import backend/app/main.py"]
  Settings["get_settings() loads .env + backend/.env"]
  Embeddings["Create EmbeddingService"]
  Store["Create PlatformStore"]
  Connect["Try Supabase connection"]
  SeedMemory["Seed demo memory cards"]
  SeedDocs["Seed demo documents + chunks"]
  Groq["Create GroqRouter"]
  Workflow["Create Flow360Workflow"]
  BuildGraph["Try to compile LangGraph"]
  FastAPI["Create FastAPI app"]
  CORS["Add CORS middleware"]
  Routes["Register routes"]
  Ready["Backend ready"]

  Cmd --> Import --> Settings --> Embeddings --> Store --> Connect
  Connect --> SeedMemory --> SeedDocs --> Groq --> Workflow --> BuildGraph
  BuildGraph --> FastAPI --> CORS --> Routes --> Ready
```

### 4.2 Frontend Startup

```mermaid
flowchart TD
  Cmd["npm run dev"]
  Next["Next.js dev server starts"]
  Routes["App Router discovers routes"]
  Layout["Load src/app/layout.tsx"]
  Landing["Render / landing page"]
  AppRoute["Navigate to /app"]
  Dashboard["Render FlowDashboard client component"]
  InitialState["Initialize React useState from fallbackDashboardState"]
  Effect["useEffect calls getDashboardState()"]
  Backend["GET /demo/state"]
  Merge["Merge backend data with fallback data"]
  Ready["Dashboard ready"]

  Cmd --> Next --> Routes --> Layout --> Landing
  Landing --> AppRoute --> Dashboard --> InitialState --> Effect --> Backend --> Merge --> Ready
```

### 4.3 Startup Responsibility Split

```mermaid
flowchart LR
  subgraph BackendStartup["Backend Startup"]
    B1["Load config"]
    B2["Create shared services"]
    B3["Seed fallback data"]
    B4["Register API routes"]
  end

  subgraph FrontendStartup["Frontend Startup"]
    F1["Start Next.js"]
    F2["Render route"]
    F3["Initialize fallback state"]
    F4["Fetch backend demo state"]
  end

  BackendStartup --> Runtime["Ready to handle API requests"]
  FrontendStartup --> Runtime
```

## 5. Component Diagram

### 5.1 Frontend Component Interaction

`FlowDashboard` is currently a large single component with internal render helper functions rather than many extracted child components.

```mermaid
flowchart TD
  AppPage["src/app/app/page.tsx"]
  FlowDashboard["FlowDashboard"]

  subgraph State["React State In FlowDashboard"]
    StateDashboard["state: DashboardState"]
    StateRun["run: AgentRunResult | null"]
    StateSelected["selected: Recommendation"]
    StateInteraction["interaction: string"]
    StateActive["activeView: command/intake/memory/trace"]
    StateLoading["isRunning / isAskingMemory / uploadStatus"]
  end

  subgraph Helpers["Render Helpers"]
    Command["commandView()"]
    Intake["intakeView()"]
    Memory["memoryView()"]
    Trace["traceView()"]
    Inbox["recommendationInbox()"]
    Selected["selectedAction()"]
    Flow["agentDecisionFlow()"]
    Graph["memoryGraph()"]
    Ask["memoryAskPanel()"]
  end

  subgraph API["API Functions"]
    GetState["getDashboardState()"]
    RunPlanner["runPlanner()"]
    Review["reviewRecommendation()"]
    Upload["uploadDocument()"]
    AskMemory["askMemory()"]
  end

  AppPage --> FlowDashboard
  FlowDashboard --> State
  FlowDashboard --> Helpers
  FlowDashboard --> API
  Command --> Inbox
  Command --> Selected
  Command --> Flow
  Memory --> Graph
  Memory --> Ask
  Intake --> RunPlanner
  FlowDashboard --> GetState
```

### 5.2 Dashboard View Navigation

```mermaid
stateDiagram-v2
  [*] --> Command
  Command --> Intake: click Intake nav
  Command --> Memory: click Memory nav
  Command --> Trace: click Trace nav
  Intake --> Command: Run Planner completes
  Intake --> Memory: click Memory nav
  Memory --> Command: click Command nav
  Memory --> Trace: click Trace nav
  Trace --> Command: click Command nav
```

## 6. Backend Architecture

### 6.1 Routes, Controllers, Services, Utilities, Database, AI

```mermaid
flowchart TD
  subgraph Controllers["Routes / Controllers: backend/app/main.py"]
    RHealth["GET /health"]
    RDemo["GET /demo/state"]
    RIngest["POST /ingest/text, /ingest/upload, /ingest/demo"]
    RAgent["POST /agent/run"]
    RReview["POST /recommendations/{id}/review"]
    RMemory["GET /memory..., POST /memory/query"]
  end

  subgraph DomainWorkflow["Workflow / Domain Orchestration"]
    WF["Flow360Workflow"]
    Nodes["Planner, Ingestion, Retrieval, Analysis, Recommendation, Memory"]
  end

  subgraph Services["Services"]
    Store["PlatformStore"]
    Retriever["EnterpriseRetriever"]
    Groq["GroqRouter"]
    Embed["EmbeddingService"]
    Chunk["chunk_text"]
  end

  subgraph Utilities["Utilities"]
    Config["get_settings"]
    Models["Pydantic models"]
    DemoData["Demo constants"]
    Extract["main._extract_text"]
  end

  subgraph DataLayer["Database Layer"]
    Supabase["Supabase client"]
    Tables["documents, chunks, runs, recommendations, memory"]
    RPC["match_document_chunks"]
    MemoryFallback["In-memory dict/list fallback"]
  end

  subgraph AILayer["AI Layer"]
    GroqAPI["Groq LLM API"]
    OllamaAPI["Ollama /api/embeddings"]
    HashFallback["Deterministic hash embeddings"]
  end

  Controllers --> DomainWorkflow
  Controllers --> Store
  Controllers --> Utilities
  WF --> Nodes
  Nodes --> Store
  Nodes --> Retriever
  Nodes --> Groq
  Store --> Chunk
  Store --> Embed
  Store --> Supabase
  Supabase --> Tables
  Supabase --> RPC
  Store --> MemoryFallback
  Groq --> GroqAPI
  Embed --> OllamaAPI
  Embed --> HashFallback
```

### 6.2 Backend Layer Legend

| Layer | Responsibility | Example |
| --- | --- | --- |
| Route/controller | HTTP boundary and request validation | `run_agent(payload)` |
| Workflow | Business process order | `Flow360Workflow.run()` |
| Service | Integration or reusable capability | `GroqRouter`, `EmbeddingService` |
| Store/repository | Persistence and retrieval | `PlatformStore` |
| Utility | Small focused helper | `chunk_text`, `_extract_text` |
| Model | Data contract and validation | `Recommendation`, `AgentRunResult` |

## 7. Database Schema / ER Diagram

### 7.1 Supabase ER Diagram

```mermaid
erDiagram
  accounts {
    text id PK
    text name
    text segment
    text health
    date renewal_date
    jsonb metadata
    timestamptz created_at
    timestamptz updated_at
  }

  contacts {
    text id PK
    text account_id FK
    text name
    text role
    text influence
    text sentiment
    jsonb metadata
  }

  job_reqs {
    text id PK
    text account_id FK
    text title
    int openings
    date start_date
    text urgency
    text status
    jsonb metadata
  }

  candidates {
    text id PK
    text name
    text role
    date availability_date
    text compliance_status
    numeric rate_variance_percent
    jsonb metadata
  }

  interactions {
    text id PK
    text account_id FK
    text title
    text source_type
    text content
    jsonb metadata
  }

  documents {
    text id PK
    text account_id
    text title
    text source_type
    text content
    text storage_path
    jsonb metadata
  }

  document_chunks {
    text id PK
    text document_id FK
    text account_id
    int chunk_index
    text content
    vector embedding
    jsonb metadata
  }

  agent_runs {
    text id PK
    text account_id
    text objective
    text status
    jsonb analysis
    jsonb agent_trace
    jsonb metadata
  }

  recommendations {
    text id PK
    text account_id
    text run_id FK
    text title
    text action
    text category
    text priority
    int confidence
    jsonb evidence
    text status
  }

  recommendation_feedback {
    text id PK
    text recommendation_id FK
    text decision
    text reviewer
    text notes
  }

  memory_cards {
    text id PK
    text entity_type
    text entity_id
    text title
    text memory_type
    text summary
    int confidence
    jsonb metadata
  }

  business_rules {
    text id PK
    text name
    text domain
    text rule_type
    text condition
    text action
    text severity
  }

  accounts ||--o{ contacts : has
  accounts ||--o{ job_reqs : has
  accounts ||--o{ interactions : has
  documents ||--o{ document_chunks : split_into
  agent_runs ||--o{ recommendations : produces
  recommendations ||--o{ recommendation_feedback : reviewed_by
```

### 7.2 Tables Used Heavily vs Lightly

```mermaid
flowchart LR
  subgraph HeavilyUsed["Heavily used by current code"]
    Documents["documents"]
    Chunks["document_chunks"]
    Runs["agent_runs"]
    Recs["recommendations"]
    Feedback["recommendation_feedback"]
    Memory["memory_cards"]
  end

  subgraph SeededButLight["Seeded / platform-ready, lightly used"]
    Accounts["accounts"]
    Contacts["contacts"]
    Reqs["job_reqs"]
    Candidates["candidates"]
    Rules["business_rules"]
    Interactions["interactions"]
  end

  Documents --> Chunks
  Runs --> Recs
  Recs --> Feedback
  Feedback --> Memory
  Accounts -. future richer queries .-> Contacts
  Accounts -. future richer queries .-> Reqs
  Reqs -. future richer matching .-> Candidates
  Rules -. future policy engine .-> Recs
```

## 8. AI Pipeline

### 8.1 Complete AI Pipeline

```mermaid
flowchart TD
  Input["Input: interaction text, uploaded files, demo docs"]
  Extract["Text extraction: PDF/DOCX/plain text"]
  Chunk["Chunking: LlamaIndex SentenceSplitter or local overlap splitter"]
  Embed["Embeddings: Ollama nomic-embed-text or deterministic hash fallback"]
  Store["Store chunks: Supabase document_chunks or in-memory chunks"]
  Query["Planner query: objective + interaction"]
  QueryEmbed["Embed query"]
  Retrieve["Retrieve context: pgvector RPC or keyword fallback"]
  Evidence["Evidence objects: source id, title, type, snippet, relevance"]
  AnalysisPrompt["Analysis prompt: risks, opportunities, missing info, decision points"]
  ReasoningModel["Groq reasoning model"]
  AnalysisJSON["Structured analysis JSON"]
  RecPrompt["Recommendation prompt: ranked actions with evidence indexes"]
  RecJSON["Structured recommendation JSON"]
  Normalize["Normalize priority, confidence, evidence mapping"]
  Output["Recommendation[] with rationale, confidence, evidence, owner, due date"]

  Input --> Extract --> Chunk --> Embed --> Store
  Query --> QueryEmbed --> Retrieve
  Store --> Retrieve
  Retrieve --> Evidence
  Evidence --> AnalysisPrompt
  AnalysisPrompt --> ReasoningModel --> AnalysisJSON
  AnalysisJSON --> RecPrompt
  Evidence --> RecPrompt
  RecPrompt --> ReasoningModel --> RecJSON --> Normalize --> Output
```

### 8.2 Agent Pipeline

```mermaid
flowchart LR
  Planner["Planner Agent<br/>selects workflow"]
  Ingestion["Ingestion Agent<br/>stores interaction"]
  Retrieval["Retrieval Agent<br/>finds evidence"]
  Analyst["Business Analyst Agent<br/>risk + opportunity"]
  Recommender["Recommendation Agent<br/>ranked next actions"]
  Memory["Memory Agent<br/>prepares updates"]
  Human["Human Review<br/>approve/reject"]
  Feedback["Episodic Memory<br/>review feedback"]

  Planner --> Ingestion --> Retrieval --> Analyst --> Recommender --> Memory --> Human --> Feedback
```

### 8.3 AI Failure And Fallback Paths

```mermaid
flowchart TD
  NeedEmbedding["Need embedding"]
  OllamaTry["Try Ollama"]
  OllamaOK{"Ollama available?"}
  UseOllama["Use Ollama vector"]
  Hash["Use deterministic hash vector"]

  NeedLLM["Need LLM JSON"]
  GroqTry["Try Groq API keys"]
  GroqOK{"Groq returned usable JSON?"}
  UseGroq["Use parsed model JSON"]
  FallbackJSON["Use hardcoded fallback JSON"]

  NeedRetrieval["Need retrieval"]
  SupabaseTry["Try Supabase pgvector RPC"]
  SupabaseOK{"Supabase returned chunks?"}
  UseVector["Use semantic vector results"]
  Keyword["Use keyword fallback search"]

  NeedEmbedding --> OllamaTry --> OllamaOK
  OllamaOK -->|yes| UseOllama
  OllamaOK -->|no| Hash

  NeedLLM --> GroqTry --> GroqOK
  GroqOK -->|yes| UseGroq
  GroqOK -->|no| FallbackJSON

  NeedRetrieval --> SupabaseTry --> SupabaseOK
  SupabaseOK -->|yes| UseVector
  SupabaseOK -->|no| Keyword
```

## 9. Authentication Flow

### 9.1 Current State: No Authentication Implemented

There is no login, session, JWT, role check, or per-user authorization in the current code. The dashboard is open to whoever can access the frontend and backend.

```mermaid
flowchart TD
  User["User opens /app"]
  Dashboard["Dashboard loads"]
  API["Frontend calls backend"]
  Backend["Backend handles request"]
  Data["Returns data"]

  User --> Dashboard --> API --> Backend --> Data

  Missing["Missing: login, session, JWT, RBAC, tenant checks"]
  Missing -. not implemented .- Dashboard
  Missing -. not implemented .- Backend
```

### 9.2 Production Authentication Flow To Add Later

```mermaid
sequenceDiagram
  autonumber
  actor User
  participant Frontend as Next.js Frontend
  participant Auth as Auth Provider / Supabase Auth
  participant Backend as FastAPI Backend
  participant DB as Supabase Postgres

  User->>Frontend: Open /app
  Frontend->>Auth: Check session
  Auth-->>Frontend: No session
  Frontend->>Auth: Login with credentials or SSO
  Auth-->>Frontend: Access token / session
  Frontend->>Backend: API request with Authorization header
  Backend->>Auth: Validate token or verify JWT
  Backend->>DB: Query allowed tenant/account data
  DB-->>Backend: Authorized rows
  Backend-->>Frontend: Response
```

## 10. Sequence Diagrams

### 10.1 Run Planner Sequence

```mermaid
sequenceDiagram
  autonumber
  actor User
  participant Dashboard as FlowDashboard
  participant API as api.ts
  participant Route as POST /agent/run
  participant Workflow as Flow360Workflow
  participant Store as PlatformStore
  participant Retriever as EnterpriseRetriever
  participant Groq as GroqRouter

  User->>Dashboard: Click Run Planner
  Dashboard->>Dashboard: setIsRunning(true)
  Dashboard->>API: runPlanner(interaction)
  API->>Route: POST /agent/run
  Route->>Workflow: run(payload)
  Workflow->>Workflow: _planner_node()
  Workflow->>Store: ingest_text()
  Store-->>Workflow: IngestResponse
  Workflow->>Retriever: search(query)
  Retriever->>Store: retrieve_context(query)
  Store-->>Retriever: Evidence[]
  Retriever-->>Workflow: Evidence[]
  Workflow->>Groq: complete_json(analysis)
  Groq-->>Workflow: analysis dict or fallback
  Workflow->>Groq: complete_json(recommendations)
  Groq-->>Workflow: recommendations JSON or fallback
  Workflow->>Workflow: _select_evidence()
  Workflow->>Store: save_run()
  Workflow->>Store: save_recommendations()
  Workflow-->>Route: AgentRunResult
  Route-->>API: JSON
  API-->>Dashboard: AgentRunResult
  Dashboard->>Dashboard: setRun(result)
  Dashboard->>Dashboard: setSelected(top recommendation)
  Dashboard->>Dashboard: setActiveView(command)
  Dashboard->>Dashboard: render recommendations
```

### 10.2 Upload Document Sequence

```mermaid
sequenceDiagram
  autonumber
  actor User
  participant Dashboard as FlowDashboard
  participant API as uploadDocument()
  participant Route as POST /ingest/upload
  participant Extract as _extract_text()
  participant Store as PlatformStore
  participant Chunk as chunk_text()
  participant Embed as EmbeddingService
  participant DB as Supabase or Memory

  User->>Dashboard: Choose file
  Dashboard->>API: uploadDocument(file)
  API->>Route: multipart/form-data
  Route->>Extract: extract text from PDF/DOCX/plain text
  Extract-->>Route: text
  Route->>Store: ingest_text(account, filename, text)
  Store->>Chunk: chunk_text(text)
  Chunk-->>Store: chunks
  Store->>Embed: embed(each chunk)
  Embed-->>Store: vectors
  Store->>DB: upsert document + chunks or store in memory
  DB-->>Store: success
  Store-->>Route: IngestResponse
  Route-->>API: JSON
  API-->>Dashboard: chunks_created
  Dashboard->>Dashboard: setUploadStatus("N chunks indexed")
```

### 10.3 Review Recommendation Sequence

```mermaid
sequenceDiagram
  autonumber
  actor User
  participant Dashboard as FlowDashboard
  participant API as reviewRecommendation()
  participant Route as POST /recommendations/{id}/review
  participant Store as PlatformStore
  participant DB as Supabase or Memory

  User->>Dashboard: Click Approve or Reject
  Dashboard->>API: reviewRecommendation(id, decision)
  API->>Route: POST decision + reviewer + notes
  Route->>Store: review_recommendation()
  Store->>Store: update recommendation status
  Store->>DB: update recommendations table
  Store->>DB: insert recommendation_feedback
  Store->>Store: _write_feedback_memory()
  Store->>DB: upsert memory_cards
  Store-->>Route: review record
  Route-->>API: JSON
  API-->>Dashboard: success or fallback
  Dashboard->>Dashboard: update selected/status/memory state
```

### 10.4 Ask Memory Sequence

```mermaid
sequenceDiagram
  autonumber
  actor User
  participant Dashboard as FlowDashboard
  participant API as askMemory()
  participant Route as POST /memory/query
  participant Store as PlatformStore
  participant LLM as GroqRouter

  User->>Dashboard: Ask memory question
  Dashboard->>API: askMemory(question)
  API->>Route: POST /memory/query
  Route->>Store: get_memory(entity)
  Store-->>Route: MemoryCard[]
  Route->>Store: retrieve_context(question)
  Store-->>Route: Evidence[]
  alt Groq enabled
    Route->>LLM: complete(memory answer prompt)
    LLM-->>Route: answer text
  else Groq unavailable
    Route->>Route: build fallback answer
  end
  Route-->>API: MemoryQueryResponse
  API-->>Dashboard: answer + confidence + sources
  Dashboard->>Dashboard: render Memory Answer
```

## 11. Deployment Diagram

### 11.1 Current Local Development Deployment

```mermaid
flowchart TD
  subgraph DeveloperMachine["Developer Machine"]
    Browser["Browser: http://localhost:3000"]
    NextDev["Next.js dev server: npm run dev"]
    Uvicorn["FastAPI Uvicorn: port 8000"]
    Ollama["Ollama local: port 11434"]
    EnvFiles["frontend/.env.local + backend/.env"]
  end

  subgraph Cloud["Cloud Services"]
    Groq["Groq API"]
    Supabase["Supabase project"]
  end

  Browser --> NextDev
  NextDev --> Uvicorn
  Uvicorn --> Ollama
  Uvicorn --> Groq
  Uvicorn --> Supabase
  EnvFiles --> NextDev
  EnvFiles --> Uvicorn
```

### 11.2 Production Deployment Option

```mermaid
flowchart TD
  Users["Users"]
  CDN["Vercel / CDN"]
  Frontend["Next.js Frontend"]
  APIHost["Backend Host: Render/Fly/AWS/GCP/Azure"]
  Worker["Optional background ingestion worker"]
  Supabase["Supabase Postgres + pgvector + Storage"]
  Groq["Groq LLM API"]
  Embeddings["Embedding service: Ollama server or hosted embeddings"]
  Logs["Logging + metrics + tracing"]
  Secrets["Secret manager / environment variables"]

  Users --> CDN --> Frontend
  Frontend --> APIHost
  APIHost --> Supabase
  APIHost --> Groq
  APIHost --> Embeddings
  APIHost --> Logs
  APIHost --> Secrets
  Worker --> Supabase
  Worker --> Embeddings
  Worker --> Logs
  Secrets --> Worker
```

## 12. Data Flow Diagram

### 12.1 Data Movement Across The Application

```mermaid
flowchart LR
  subgraph Sources["Data Sources"]
    Meeting["Meeting notes"]
    CRM["CRM account history"]
    Emails["Emails"]
    Candidates["Candidate shortlists"]
    Policies["Playbooks and policies"]
    Feedback["Human review feedback"]
  end

  subgraph Intake["Intake"]
    TextIngest["/ingest/text"]
    Upload["/ingest/upload"]
    DemoIngest["/ingest/demo"]
    PlannerIngest["/agent/run ingestion node"]
  end

  subgraph Processing["Processing"]
    Extract["Extract text"]
    Chunk["Chunk text"]
    Embed["Embed chunks"]
    Retrieve["Retrieve evidence"]
    Reason["LLM reasoning"]
    Normalize["Normalize recommendations"]
  end

  subgraph Storage["Storage"]
    Docs["documents"]
    Chunks["document_chunks"]
    Runs["agent_runs"]
    Recs["recommendations"]
    Memory["memory_cards"]
  end

  subgraph UI["UI Outputs"]
    Inbox["Recommendation inbox"]
    Detail["Selected action detail"]
    Evidence["Evidence panel"]
    Trace["Agent trace"]
    MemoryGraph["Memory graph"]
  end

  Sources --> Intake --> Extract --> Chunk --> Embed --> Docs
  Embed --> Chunks
  Chunks --> Retrieve
  Docs --> Retrieve
  Retrieve --> Reason --> Normalize --> Recs
  Normalize --> Runs
  Feedback --> Memory
  Recs --> Inbox
  Recs --> Detail
  Retrieve --> Evidence
  Runs --> Trace
  Memory --> MemoryGraph
```

### 12.2 Live Mode vs Demo-Fallback Mode

```mermaid
flowchart TD
  Request["Backend request"]
  SupabaseConfigured{"Supabase configured?"}
  GroqConfigured{"Groq configured?"}
  OllamaAvailable{"Ollama available?"}

  LiveStore["Use Supabase store"]
  MemoryStore["Use in-memory store"]
  LiveLLM["Use Groq LLM"]
  FallbackLLM["Use fallback analysis/recommendations"]
  LiveEmb["Use Ollama embeddings"]
  HashEmb["Use hash embeddings"]

  Request --> SupabaseConfigured
  SupabaseConfigured -->|yes| LiveStore
  SupabaseConfigured -->|no| MemoryStore
  Request --> GroqConfigured
  GroqConfigured -->|yes| LiveLLM
  GroqConfigured -->|no| FallbackLLM
  Request --> OllamaAvailable
  OllamaAvailable -->|yes| LiveEmb
  OllamaAvailable -->|no| HashEmb
```

## 13. State Flow

### 13.1 Dashboard React State

```mermaid
stateDiagram-v2
  [*] --> InitialFallbackState
  InitialFallbackState --> LoadingBackendState: useEffect getDashboardState()
  LoadingBackendState --> BackendMergedState: backend returns /demo/state
  LoadingBackendState --> InitialFallbackState: backend fails

  BackendMergedState --> PlannerRunning: click Run Planner
  InitialFallbackState --> PlannerRunning: click Run Planner
  PlannerRunning --> RunResultState: runPlanner returns AgentRunResult
  PlannerRunning --> FallbackRunState: runPlanner fails

  RunResultState --> RecommendationSelected: setSelected(top recommendation)
  FallbackRunState --> RecommendationSelected: setSelected(fallback top recommendation)
  RecommendationSelected --> ReviewedState: approve/reject selected
  ReviewedState --> MemoryUpdatedState: feedback memory inserted in UI state
```

### 13.2 State Variables And What Changes Them

```mermaid
flowchart TD
  State["FlowDashboard State"]
  DashboardState["state"]
  Run["run"]
  Selected["selected"]
  Interaction["interaction"]
  ActiveView["activeView"]
  Running["isRunning"]
  UploadStatus["uploadStatus"]
  MemoryResponse["memoryResponse"]

  Effect["useEffect getDashboardState"]
  Planner["handleRunPlanner"]
  SelectClick["click recommendation"]
  EditText["textarea onChange"]
  Nav["nav button click"]
  Upload["handleUpload"]
  Ask["handleAskMemory"]
  Review["handleReview"]

  State --> DashboardState
  State --> Run
  State --> Selected
  State --> Interaction
  State --> ActiveView
  State --> Running
  State --> UploadStatus
  State --> MemoryResponse

  Effect --> DashboardState
  Planner --> Run
  Planner --> Selected
  Planner --> ActiveView
  Planner --> Running
  SelectClick --> Selected
  EditText --> Interaction
  Nav --> ActiveView
  Upload --> UploadStatus
  Ask --> MemoryResponse
  Review --> Selected
  Review --> DashboardState
```

## 14. Dependency Graph

### 14.1 Backend Module Dependency Graph

```mermaid
flowchart TD
  Main["main.py"]
  Config["config.py"]
  Models["models.py"]
  DemoData["demo_data.py"]
  Workflow["agents/workflow.py"]
  Store["services/store.py"]
  Retrieval["services/retrieval.py"]
  Embeddings["services/embeddings.py"]
  Groq["services/groq_client.py"]
  Chunk["services/llamaindex_adapter.py"]

  Main --> Config
  Main --> DemoData
  Main --> Models
  Main --> Workflow
  Main --> Embeddings
  Main --> Groq
  Main --> Store

  Workflow --> Config
  Workflow --> DemoData
  Workflow --> Models
  Workflow --> Groq
  Workflow --> Retrieval
  Workflow --> Store

  Retrieval --> DemoData
  Retrieval --> Models
  Retrieval --> Store

  Store --> Config
  Store --> DemoData
  Store --> Models
  Store --> Embeddings
  Store --> Chunk

  Embeddings --> Config
  Groq --> Config
```

### 14.2 Frontend Module Dependency Graph

```mermaid
flowchart TD
  Layout["src/app/layout.tsx"]
  Landing["src/app/page.tsx"]
  AppPage["src/app/app/page.tsx"]
  Dashboard["src/components/flow-dashboard.tsx"]
  API["src/lib/api.ts"]
  Types["src/lib/types.ts"]
  Demo["src/lib/demo-data.ts"]
  CSS["src/app/globals.css"]

  Layout --> CSS
  Landing --> CSS
  AppPage --> Dashboard
  Dashboard --> API
  Dashboard --> Demo
  Dashboard --> Types
  API --> Types
  API --> Demo
  Demo --> Types
```

### 14.3 External Dependency Graph

```mermaid
flowchart LR
  Backend["Backend"]
  Frontend["Frontend"]

  subgraph PythonDeps["Python Dependencies"]
    FastAPI["fastapi"]
    Uvicorn["uvicorn"]
    Pydantic["pydantic"]
    SupabasePy["supabase"]
    GroqPy["groq"]
    LangGraph["langgraph"]
    LlamaIndex["llama-index"]
    HTTPX["httpx"]
    PyPDF["pypdf"]
    Docx["docx2txt"]
  end

  subgraph NodeDeps["Node Dependencies"]
    Next["next"]
    React["react"]
    Tailwind["tailwindcss"]
    Lucide["lucide-react"]
    Recharts["recharts"]
    TypeScript["typescript"]
    ESLint["eslint"]
  end

  Backend --> PythonDeps
  Frontend --> NodeDeps
```

## 15. Learning Map

### 15.1 Recommended Learning Order

```mermaid
flowchart TD
  Web["1. Web basics: HTTP, JSON, client/server"]
  Git["2. Git + project navigation"]
  Python["3. Python fundamentals"]
  Pydantic["4. Type hints + Pydantic"]
  FastAPI["5. FastAPI APIs"]
  JS["6. JavaScript"]
  TS["7. TypeScript"]
  React["8. React"]
  Next["9. Next.js App Router"]
  CSS["10. Tailwind CSS + responsive UI"]
  SQL["11. SQL + PostgreSQL"]
  Supabase["12. Supabase"]
  Embeddings["13. Embeddings + vector search"]
  RAG["14. RAG"]
  LLM["15. LLM prompting + structured JSON"]
  Agents["16. Agent workflows + LangGraph"]
  Testing["17. Testing"]
  Deploy["18. Deployment + security"]

  Web --> Git
  Web --> Python
  Python --> Pydantic --> FastAPI
  Web --> JS --> TS --> React --> Next --> CSS
  SQL --> Supabase --> Embeddings --> RAG
  FastAPI --> RAG
  RAG --> LLM --> Agents
  FastAPI --> Testing
  React --> Testing
  Agents --> Deploy
  Supabase --> Deploy
```

### 15.2 Concept Clusters

```mermaid
mindmap
  root((Learn Flow360))
    Backend
      Python
      FastAPI
      Pydantic
      Environment config
      File upload
    Frontend
      JavaScript
      TypeScript
      React state
      Next.js routes
      Tailwind CSS
      Charts
    Data
      SQL
      PostgreSQL
      Supabase
      JSONB
      Indexes
      Vector columns
    AI
      Prompting
      Structured output
      Embeddings
      Retrieval
      RAG
      Agents
      Memory
    Production
      Auth
      Testing
      Logging
      Deployment
      Security
      Evaluation
```

## 16. Screens And UI

### 16.1 Major Screens And Navigation

```mermaid
flowchart TD
  Landing["Landing Page: /"]
  CTA["Get Started button"]
  Dashboard["Dashboard: /app"]

  subgraph DashboardViews["Dashboard Views"]
    Command["Command: metrics + top actions"]
    Intake["Intake: interaction text + upload"]
    Memory["Memory: graph + ask memory + evidence"]
    Trace["Trace: agent steps + run status"]
  end

  Landing --> CTA --> Dashboard
  Dashboard --> Command
  Dashboard --> Intake
  Dashboard --> Memory
  Dashboard --> Trace
  Intake -->|Run Planner completes| Command
```

### 16.2 Landing Page Purpose

Purpose:

- Explain what Flow360 is.
- Position it as an agentic decision intelligence platform.
- Provide a visually polished first impression.
- Route users to `/app`.

Screenshot:

![Landing page](docs/screenshots/landing.png)

Mobile screenshot:

![Mobile landing page](docs/screenshots/mobile-landing.png)

Wireframe:

```text
+-------------------------------------------------------------+
| Flow360                              AI Solutions Workflow  |
|-------------------------------------------------------------|
|                                                             |
|       Agentic decision intelligence for staffing teams       |
|                                                             |
|              Next-gen workforce with AI Agents               |
|                                                             |
|                  [ Get Started -> ]                         |
|                                                             |
|        +---------------------------------------------+      |
|        |        Dashboard preview / product frame     |      |
|        +---------------------------------------------+      |
|                                                             |
+-------------------------------------------------------------+
```

### 16.3 Dashboard / Command View Purpose

Purpose:

- Give the account manager an operating console.
- Show metrics.
- Show ranked recommendations.
- Show selected recommendation details.
- Show explainability signal flow.

Screenshot:

![Dashboard](docs/screenshots/dashboard.png)

Full dashboard screenshot:

![Full dashboard](docs/screenshots/dashboard-full.png)

Mobile screenshot:

![Mobile dashboard](docs/screenshots/mobile-dashboard.png)

Wireframe:

```text
+--------------------------------------------------------------------------------+
| Sidebar | Flow360 Command Center                 [Run Planner]                 |
|---------+----------------------------------------------------------------------|
| Icons   | [Critical reqs] [SLA risk] [Renewal exposure] [Memory confidence]    |
|         |                                                                      |
|         | +-----------------------------------+  +---------------------------+ |
|         | | Top Actions                       |  | Selected Action           | |
|         | | - Escalate license verification   |  | Confidence, rationale     | |
|         | | - Send CFO approval brief         |  | Owner, due, metric         | |
|         | | - Schedule renewal check-in       |  | [Approve] [Reject]         | |
|         | +-----------------------------------+  +---------------------------+ |
|         |                                      +---------------------------+ |
|         |                                      | Agent Decision Flow       | |
|         |                                      +---------------------------+ |
+--------------------------------------------------------------------------------+
```

### 16.4 Intake View Purpose

Purpose:

- Let users paste interaction notes.
- Let users upload documents.
- Trigger analysis from a specific interaction.
- Show risk/confidence trend.

```text
+--------------------------------------------------------------------------------+
| Intake                                                                          |
|--------------------------------------------------------------------------------|
| Interaction Intake                                      Risk And Confidence     |
| +--------------------------------------------------+    +-------------------+   |
| | Meeting notes textarea                           |    | line chart        |   |
| |                                                  |    | risk/confidence   |   |
| +--------------------------------------------------+    +-------------------+   |
| [Upload file] [Analyze Interaction]                    Urgency / Health         |
+--------------------------------------------------------------------------------+
```

### 16.5 Memory View Purpose

Purpose:

- Visualize account memory.
- Ask questions over persistent memory.
- Inspect memory cards and evidence for selected action.

```text
+--------------------------------------------------------------------------------+
| Memory                                                                         |
|--------------------------------------------------------------------------------|
| +-------------------------------------------+  +-----------------------------+ |
| | Memory Graph                              |  | Ask Memory                  | |
| | Account center + memory/evidence nodes    |  | question textarea + answer  | |
| +-------------------------------------------+  +-----------------------------+ |
| +----------------------+  +-----------------------------------------------+    |
| | Memory Cards         |  | Evidence For Selected Action                  |    |
| +----------------------+  +-----------------------------------------------+    |
+--------------------------------------------------------------------------------+
```

### 16.6 Trace View Purpose

Purpose:

- Explain which agent steps ran.
- Show run mode and evidence source count.
- Help judges/users understand orchestration.

```text
+--------------------------------------------------------------------------------+
| Trace                                                                          |
|--------------------------------------------------------------------------------|
| +------------------------------------------+   +-----------------------------+ |
| | Agent Trace                              |   | Agent Decision Flow         | |
| | 1 Planner Agent                          |   +-----------------------------+ |
| | 2 Ingestion Agent                        |   | Run Status                  | |
| | 3 Retrieval Agent                        |   | Mode / Actions / Sources    | |
| | 4 Business Analyst Agent                 |   +-----------------------------+ |
| | 5 Recommendation Agent                   |                                 |
| | 6 Memory Agent                           |                                 |
| +------------------------------------------+                                 |
+--------------------------------------------------------------------------------+
```

## 17. Concept-To-Code Visual Map

### 17.1 Business Concept To Code Location

```mermaid
flowchart TD
  Business["Business problem: decide next best action"]
  Interaction["Customer interaction"]
  EnterpriseContext["Enterprise context"]
  Reasoning["Business reasoning"]
  Recommendation["Next best action"]
  Review["Human review"]
  Memory["Persistent memory"]

  InteractionFile["frontend dashboard textarea<br/>backend ingest_text"]
  ContextFile["data/mock_docs<br/>documents + document_chunks"]
  ReasoningFile["workflow._analysis_node<br/>groq_client.complete_json"]
  RecommendationFile["workflow._recommendation_node<br/>models.Recommendation"]
  ReviewFile["handleReview<br/>store.review_recommendation"]
  MemoryFile["memory_cards<br/>store._write_feedback_memory"]

  Business --> Interaction --> InteractionFile
  Business --> EnterpriseContext --> ContextFile
  Business --> Reasoning --> ReasoningFile
  Business --> Recommendation --> RecommendationFile
  Business --> Review --> ReviewFile
  Business --> Memory --> MemoryFile
```

### 17.2 Platform Requirement To Implementation

```mermaid
flowchart LR
  PDF["Problem Statement"]
  Req1["Ingest interactions"]
  Req2["Retrieve enterprise knowledge"]
  Req3["Analyze risks/opportunities"]
  Req4["Recommend actions"]
  Req5["Explain evidence/confidence"]
  Req6["Human-in-the-loop"]
  Req7["Memory"]
  Req8["Reusable agents"]

  Impl1["/ingest/* + ingestion node"]
  Impl2["PlatformStore + pgvector RPC"]
  Impl3["_analysis_node"]
  Impl4["_recommendation_node"]
  Impl5["Evidence + confidence fields"]
  Impl6["Approve/Reject review route"]
  Impl7["memory_cards + feedback memory"]
  Impl8["Flow360Workflow nodes"]

  PDF --> Req1 --> Impl1
  PDF --> Req2 --> Impl2
  PDF --> Req3 --> Impl3
  PDF --> Req4 --> Impl4
  PDF --> Req5 --> Impl5
  PDF --> Req6 --> Impl6
  PDF --> Req7 --> Impl7
  PDF --> Req8 --> Impl8
```

## 18. Diagram Index

| Requirement | Where covered |
| --- | --- |
| System Architecture | Sections 1.1-1.4 |
| Folder Structure Tree | Sections 2.1-2.3 |
| Request Flow | Sections 3.1-3.2 |
| Application Startup Flow | Sections 4.1-4.3 |
| Component Diagram | Sections 5.1-5.2 |
| Backend Architecture | Sections 6.1-6.2 |
| Database Schema / ER Diagram | Sections 7.1-7.2 |
| AI Pipeline | Sections 8.1-8.3 |
| Authentication Flow | Sections 9.1-9.2 |
| Sequence Diagrams | Sections 10.1-10.4 |
| Deployment Diagram | Sections 11.1-11.2 |
| Data Flow Diagram | Sections 12.1-12.2 |
| State Flow | Sections 13.1-13.2 |
| Dependency Graph | Sections 14.1-14.3 |
| Learning Map | Sections 15.1-15.2 |
| Screens and UI | Sections 16.1-16.6 |
