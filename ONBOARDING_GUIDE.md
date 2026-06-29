# Flow360 Onboarding Guide

This guide reverse engineers Flow360 from the repository and the provided problem statement PDF, `Hackathon Project 2- Intelligent Next Best Action Platform.pdf`.

The goal is to help a new developer understand what the project does, why it is shaped this way, how the pieces fit together, and what to study before extending it.

## 1. Project Overview

### Problem Statement In Plain English

The hackathon asks for an "Intelligent Next Best Action Platform." A next best action is a recommended action a business user should take next, based on current context, business rules, past memory, and expected impact.

The PDF explicitly says this should not be just a chatbot or a basic RAG app. RAG means "retrieval augmented generation": retrieving documents, putting their text into an LLM prompt, and asking the model to answer. The requested platform needs more than that:

- Customer interaction ingestion.
- Enterprise knowledge retrieval.
- Business analysis.
- Ranked recommendations.
- Explainable evidence and confidence.
- Human review before action.
- Memory from previous interactions.
- Planner-based agent orchestration.
- Reusable architecture for other business domains.

### What Flow360 Solves

Flow360 chooses the B2B staffing/workforce domain. The fictional customer is Northstar Health Network, a healthcare staffing account that urgently needs ICU nurses and Epic analysts.

The business problem is that account managers must make decisions from scattered context:

- Meeting notes.
- CRM history.
- Candidate shortlists.
- Credentialing requirements.
- Rate card policies.
- Renewal risk notes.
- CFO approval constraints.
- Prior SLA misses.
- Competitor pressure.

Flow360 combines this context and recommends actions such as:

- Escalate a nurse candidate's license verification.
- Send the CFO a cost-risk approval brief.
- Schedule a renewal-risk check-in with the executive sponsor.

### How It Satisfies The PDF

| PDF requirement | Flow360 implementation |
| --- | --- |
| Ingest interactions | `POST /ingest/text`, `POST /ingest/upload`, `POST /ingest/demo`, plus interaction ingestion inside planner runs |
| Gather enterprise context | Mock docs, Supabase `documents` and `document_chunks`, vector search RPC, keyword fallback |
| Analyze risks/opportunities | Business Analyst Agent in `backend/app/agents/workflow.py` |
| Recommend next best actions | Recommendation Agent creates typed `Recommendation` objects |
| Explain reasoning | Each recommendation has confidence, rationale, evidence, owner, due date, and business metric |
| Human-in-the-loop | Approve/reject buttons call `POST /recommendations/{id}/review` |
| Learn from feedback | Review creates episodic memory cards |
| Planner orchestration | LangGraph `StateGraph` with planner, ingestion, retrieval, analysis, recommendation, memory nodes |
| Reusable platform | Domain data, prompts, schema, and UI labels can be swapped for other B2B workflows |

### High-Level Architecture

```mermaid
flowchart TD
  U["User in Next.js dashboard"] --> F["frontend/src/lib/api.ts"]
  F --> API["FastAPI backend in backend/app/main.py"]
  API --> W["Flow360Workflow"]
  W --> P["Planner Agent"]
  P --> I["Ingestion Agent"]
  I --> S["PlatformStore"]
  S --> C["Chunk text"]
  C --> E["EmbeddingService"]
  E --> O["Ollama embeddings or deterministic fallback"]
  S --> DB["Supabase Postgres + pgvector or in-memory fallback"]
  P --> R["Retrieval Agent"]
  R --> DB
  P --> A["Business Analyst Agent"]
  A --> G["Groq LLM or fallback JSON"]
  P --> N["Recommendation Agent"]
  N --> G
  P --> M["Memory Agent"]
  M --> S
  API --> F
  F --> U
```

### Data Flow

1. The user opens the dashboard.
2. The frontend calls `GET /demo/state`.
3. The backend returns account data, metrics, memory cards, risk trend, demo interaction, and existing recommendations.
4. The user clicks `Run Planner`.
5. The frontend calls `POST /agent/run`.
6. The backend creates a workflow state with `run_id`, `account_id`, `objective`, and interaction text.
7. The workflow ingests the interaction as a document.
8. The store chunks the text and creates embeddings.
9. Retrieval finds relevant chunks from Supabase pgvector or local keyword search.
10. The analyst agent asks Groq for structured JSON analysis, or uses fallback analysis.
11. The recommendation agent asks Groq for structured JSON recommendations, or uses fallback recommendations.
12. Recommendations are saved in memory and optionally Supabase.
13. The frontend renders ranked actions, evidence, trace, and memory.
14. The user approves or rejects an action.
15. The backend writes review feedback as episodic memory.

### Execution Flow

Application startup:

1. `uvicorn app.main:app --reload --app-dir backend --port 8000` imports `backend/app/main.py`.
2. `get_settings()` loads environment variables from `.env` and `backend/.env`.
3. `EmbeddingService(settings)` is created.
4. `PlatformStore(settings, embeddings)` is created.
5. The store attempts to connect to Supabase.
6. The store seeds in-memory demo memory and demo documents.
7. `GroqRouter(settings)` is created.
8. `Flow360Workflow(settings, store, llm)` is created.
9. The workflow tries to compile a LangGraph graph.
10. `FastAPI(...)` creates the HTTP application and registers routes.

Frontend startup:

1. `npm run dev` starts Next.js.
2. `/` renders `frontend/src/app/page.tsx`, the landing page.
3. `/app` renders `frontend/src/app/app/page.tsx`, which loads `FlowDashboard`.
4. `FlowDashboard` is a client component, so it runs in the browser.
5. On mount, `useEffect` calls `getDashboardState()`.
6. If the backend responds, live/demo backend data is used.
7. If the backend fails, `fallbackDashboardState` keeps the UI usable.

## 2. Folder Structure And Important Files

### Root

| Path | Purpose | Interactions | Concepts to understand |
| --- | --- | --- | --- |
| `README.md` | Main project overview, setup, architecture, endpoints, mock data, troubleshooting | Points to backend, frontend, Supabase, docs | Markdown, full-stack app structure, environment variables |
| `FEATURES.md` | Feature-by-feature mapping to hackathon requirements | References backend workflow, dashboard, Supabase, memory | Product requirements, demo positioning |
| `.gitignore` | Prevents secrets, virtualenvs, build outputs, caches, and logs from being committed | Applies to backend and frontend generated files | Git ignore rules, secret hygiene |
| `ONBOARDING_GUIDE.md` | This guide | Summarizes the repository and PDF | Codebase onboarding |

Note: this local folder is not currently recognized as a Git repository by `git status`, even though the files look like a copied project. That means local Git history is not available here.

### `backend/`

Backend Python API and AI workflow.

| Path | Purpose | Interactions | Concepts |
| --- | --- | --- | --- |
| `backend/.env.example` | Template for backend configuration | Read indirectly by developer; actual `.env` is loaded by `config.py` | Environment variables, API keys, configuration |
| `backend/requirements.txt` | Python dependency list | Used by `pip install -r` | Python packaging, pinned dependencies |
| `backend/app/__init__.py` | Marks `app` as a Python package | Enables imports like `from app.config import ...` | Python packages |
| `backend/app/config.py` | Loads settings for CORS, Groq, Supabase, Ollama, embedding size | Used by `main.py`, services, workflow | Dataclasses, environment variables, caching, configuration aliases |
| `backend/app/models.py` | Pydantic data models for API requests/responses and internal objects | Used by routes, store, workflow, frontend type mirrors | Pydantic, validation, JSON serialization, type hints |
| `backend/app/demo_data.py` | Fictional account, documents, metrics, risk trend, memory cards | Seeded by `PlatformStore`; mirrored in frontend fallback data | Mock data, domain modeling |
| `backend/app/main.py` | FastAPI application entry point | Wires settings, embeddings, store, Groq, workflow, and routes | HTTP APIs, file upload, CORS, dependency initialization |

### `backend/app/agents/`

Agent orchestration layer.

| Path | Purpose | Interactions | Concepts |
| --- | --- | --- | --- |
| `__init__.py` | Package marker | Enables `app.agents.workflow` imports | Python package structure |
| `workflow.py` | Main planner-led workflow | Uses `PlatformStore`, `EnterpriseRetriever`, `GroqRouter`, Pydantic models, LangGraph | State machines, agents, fallback design, structured LLM outputs |

Important classes in `workflow.py`:

- `FlowState`: a typed dictionary representing workflow state as it moves through nodes.
- `Flow360Workflow`: owns the graph and exposes `run()`.
- Planner node: creates the plan.
- Ingestion node: stores the interaction.
- Retrieval node: retrieves evidence.
- Analysis node: produces structured risk/opportunity analysis.
- Recommendation node: creates `Recommendation` objects.
- Memory node: prepares memory updates.

### `backend/app/services/`

Backend service abstractions.

| Path | Purpose | Interactions | Concepts |
| --- | --- | --- | --- |
| `__init__.py` | Package marker | Enables service imports | Python package structure |
| `embeddings.py` | Converts text into numeric vectors | Calls Ollama `/api/embeddings`; falls back to deterministic hash vectors | Embeddings, HTTP calls, fallback logic, vector dimensions |
| `groq_client.py` | Wraps Groq chat completions and JSON parsing | Used by workflow and memory query | LLM APIs, system/user prompts, key rotation, JSON extraction |
| `llamaindex_adapter.py` | Chunks long text into retrieval-friendly pieces | Uses LlamaIndex `SentenceSplitter` if available, local splitter otherwise | Text chunking, overlap, optional dependencies |
| `retrieval.py` | Thin retrieval facade | Calls `PlatformStore.retrieve_context()` | Facade pattern, separation of concerns |
| `store.py` | Storage and retrieval layer | Talks to Supabase if configured, otherwise local in-memory lists/dicts | Repository pattern, vector search, keyword search, persistence, graceful degradation |

### `frontend/`

Next.js web application.

| Path | Purpose | Interactions | Concepts |
| --- | --- | --- | --- |
| `frontend/.env.example` | Frontend API URL template | Read by Next.js through `NEXT_PUBLIC_API_URL` | Public environment variables |
| `frontend/.gitignore` | Default Next.js ignores | Prevents frontend build/dependency files from being committed | Git hygiene |
| `frontend/package.json` | Scripts and npm dependencies | Used by `npm install`, `npm run dev`, `npm run build`, `npm run lint` | npm, scripts, dependencies |
| `frontend/package-lock.json` | Exact dependency resolution | Generated by npm | Lockfiles, reproducible installs |
| `frontend/tsconfig.json` | TypeScript compiler config | Enables strict mode and `@/*` import alias | TypeScript configuration |
| `frontend/eslint.config.mjs` | ESLint rules | Used by `npm run lint` | Static analysis, code quality |
| `frontend/postcss.config.mjs` | Tailwind/PostCSS setup | Lets Tailwind CSS run through PostCSS | CSS tooling |
| `frontend/next.config.ts` | Next.js config placeholder | Currently no custom settings | Next.js configuration |
| `frontend/README.md` | Default create-next-app readme | Less project-specific than root README | Next.js basics |

### `frontend/src/app/`

Next.js App Router files. The App Router maps folders/files to routes.

| Path | Purpose | Interactions | Concepts |
| --- | --- | --- | --- |
| `layout.tsx` | Root HTML shell, font setup, metadata | Wraps all pages | React layouts, metadata, Next fonts |
| `page.tsx` | Landing page at `/` | Links to `/app`, imports lucide icons, uses global CSS classes | React components, Tailwind, responsive layout |
| `app/page.tsx` | Dashboard route at `/app` | Renders `FlowDashboard` | Route nesting |
| `globals.css` | Global Tailwind import and custom CSS scene styles | Used by all frontend pages | CSS variables, media queries, animations, utility classes |
| `favicon.ico` | Browser tab icon | Loaded automatically by Next.js | Static assets |

### `frontend/src/components/`

| Path | Purpose | Interactions | Concepts |
| --- | --- | --- | --- |
| `flow-dashboard.tsx` | Main operator dashboard UI | Calls `api.ts`, uses `demo-data.ts`, renders metrics, intake, memory, trace, approvals | React state, effects, event handlers, conditional rendering, charts, file upload |

Key dashboard views:

- `command`: top actions, selected action, agent decision flow.
- `intake`: interaction textarea, upload, risk chart.
- `memory`: memory graph, ask memory, memory cards, evidence.
- `trace`: agent run trace and status.

### `frontend/src/lib/`

| Path | Purpose | Interactions | Concepts |
| --- | --- | --- | --- |
| `api.ts` | Frontend API wrapper | Calls FastAPI routes and falls back to demo data | Fetch API, JSON, FormData, error handling |
| `types.ts` | TypeScript versions of backend models | Used by dashboard and API wrapper | Type aliases, frontend/backend contracts |
| `demo-data.ts` | Frontend fallback data | Used when backend is offline | Mock data, resilient UI |

### `frontend/public/`

Default SVG assets from the Next.js template:

- `file.svg`
- `globe.svg`
- `next.svg`
- `vercel.svg`
- `window.svg`

They are not central to the Flow360 business logic.

### `supabase/sql/`

SQL scripts to set up the database. They must be run in order.

| Path | Purpose | Interactions | Concepts |
| --- | --- | --- | --- |
| `001_extensions.sql` | Enables `vector` and `pgcrypto`; creates private storage bucket | Required before vector columns and storage usage | PostgreSQL extensions, Supabase storage |
| `002_schema.sql` | Creates accounts, contacts, job reqs, candidates, interactions, documents, chunks, runs, recommendations, feedback, memory, rules | Used by backend store and future extensions | Relational schema, constraints, indexes, JSONB, vector columns |
| `003_vector_search.sql` | Creates `match_document_chunks` RPC | Called by `PlatformStore.retrieve_context()` | SQL functions, vector similarity, cosine distance |
| `004_seed_data.sql` | Seeds account, contacts, reqs, candidates, documents, memory, rules | Gives Supabase a starting demo state | Seed data, upsert, demo setup |

Important note: `004_seed_data.sql` inserts documents but does not create embeddings for `document_chunks`. The backend's `/ingest/demo` route creates chunks and embeddings.

### `data/mock_docs/`

Human-readable mock enterprise documents. These support the demo story and can be uploaded/ingested. The backend also duplicates this content in `demo_data.py` so fallback mode works without reading files.

| File | What it represents |
| --- | --- |
| `northstar_meeting_transcript.md` | Customer meeting notes with role demand, CFO concerns, Priya license blocker |
| `crm_account_history.md` | Account history, renewal date, prior SLA misses, open reqs |
| `candidate_shortlist.csv` | ICU nurse candidates and compliance/rate status |
| `epic_analyst_shortlist.csv` | Epic analyst candidates |
| `credentialing_checklist.md` | Compliance checklist for healthcare staffing |
| `staffing_escalation_playbook.md` | Rules for strategic accounts, SLA risk, premium rates |
| `rate_card_policy.md` | Commercial policy for rate variance and CFO approval |
| `replacement_guarantee_policy.md` | Rules for offering a replacement guarantee |
| `cfo_email_thread.md` | CFO's request for cost-risk justification |
| `renewal_risk_notes.md` | Account health and competitor pressure |
| `stakeholder_map.md` | Key people and what they care about |
| `may_sla_incident_rca.md` | Root cause of prior SLA incident |
| `competitor_intelligence.md` | Competing vendor offer and Flow360 differentiation |

### `docs/`

Project-facing documentation and screenshots.

| Path | Purpose |
| --- | --- |
| `architecture_walkthrough.md` | 5-minute architecture explanation for judges |
| `demo_script.md` | Presenter script for the hackathon demo |
| `setup.md` | Short setup guide |
| `flow360-explainer.html` | Standalone visual explainer page |
| `screenshots/*.png` | Desktop/mobile screenshots of landing and dashboard |

## 3. Technologies Used

### Backend Technologies

| Technology | What it is | Why used here | Where used | Learn first | Docs/resources |
| --- | --- | --- | --- | --- | --- |
| Python | General-purpose programming language | Fast backend development and strong AI ecosystem | All backend files | Variables, functions, classes, modules | [Python tutorial](https://docs.python.org/3/tutorial/) |
| FastAPI | Python web framework for APIs | Simple typed routes, automatic docs, file uploads | `main.py` | HTTP, JSON, Python type hints | [FastAPI docs](https://fastapi.tiangolo.com/) |
| Uvicorn | ASGI web server | Runs FastAPI locally | Startup command | Web servers, request/response | [Uvicorn docs](https://www.uvicorn.org/) |
| Pydantic | Data validation library | Validates request/response models | `models.py` | Python classes, type hints | [Pydantic docs](https://docs.pydantic.dev/latest/) |
| python-dotenv | Loads `.env` files | Keeps secrets/config outside code | `config.py` | Environment variables | [python-dotenv PyPI](https://pypi.org/project/python-dotenv/) |
| Supabase Python client | Client for Supabase APIs | Reads/writes Postgres tables and RPCs | `store.py` | Databases, API clients | [Supabase Python docs](https://supabase.com/docs/reference/python/introduction) |
| Groq SDK | Client for Groq-hosted LLM inference | Calls Llama models for analysis/recommendations | `groq_client.py` | LLM prompts, JSON | [Groq docs](https://console.groq.com/docs/overview) |
| LangGraph | Graph workflow framework for agents | Makes planner/agent stages explicit | `workflow.py` | State machines, agents | [LangGraph docs](https://langchain-ai.github.io/langgraph/) |
| LlamaIndex | LLM data framework | Used here mainly for sentence chunking | `llamaindex_adapter.py` | RAG, chunking | [LlamaIndex docs](https://developers.llamaindex.ai/python/framework/) |
| httpx | Python HTTP client | Calls local Ollama embeddings endpoint | `embeddings.py` | HTTP methods, JSON | [httpx docs](https://www.python-httpx.org/) |
| pypdf | PDF text extraction | Extracts uploaded PDF text | `main.py` | Files, binary data | [pypdf docs](https://pypdf.readthedocs.io/) |
| docx2txt | Word document text extraction | Extracts uploaded `.docx`/`.doc` text best-effort | `main.py` | File formats | [docx2txt PyPI](https://pypi.org/project/docx2txt/) |

### Frontend Technologies

| Technology | What it is | Why used here | Where used | Learn first | Docs/resources |
| --- | --- | --- | --- | --- | --- |
| JavaScript | Browser programming language | React and Next.js run on it | Frontend runtime | Variables, functions, arrays, objects | [MDN JavaScript learning](https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Scripting) |
| TypeScript | JavaScript with static types | Reduces frontend/backend contract mistakes | `.ts`, `.tsx`, `types.ts` | JavaScript basics | [TypeScript docs](https://www.typescriptlang.org/docs/) |
| React | UI library based on components | Builds interactive dashboard | `page.tsx`, `flow-dashboard.tsx` | JavaScript, HTML, CSS | [React Learn](https://react.dev/learn) |
| Next.js | React framework | Routing, app layout, dev server, build pipeline | `frontend/src/app` | React basics | [Next.js docs](https://nextjs.org/docs), [Learn Next.js](https://nextjs.org/learn) |
| Tailwind CSS | Utility-first CSS framework | Fast styling with classes | JSX class names, `globals.css` | HTML/CSS basics | [Tailwind docs](https://tailwindcss.com/docs) |
| Recharts | React chart library | Risk/confidence line chart | `flow-dashboard.tsx` | React props/components | [Recharts docs](https://recharts.org/) |
| lucide-react | React icon package | Dashboard and landing icons | `page.tsx`, `flow-dashboard.tsx` | React components | [Lucide React docs](https://lucide.dev/guide/react) |
| ESLint | Static code checker | Catches frontend issues | `eslint.config.mjs` | JavaScript modules | [ESLint docs](https://eslint.org/docs/latest/) |
| PostCSS | CSS processing tool | Runs Tailwind plugin | `postcss.config.mjs` | CSS build tools | [PostCSS docs](https://postcss.org/) |

### Data, AI, And Infrastructure

| Technology | What it is | Why used here | Where used | Learn first | Docs/resources |
| --- | --- | --- | --- | --- | --- |
| PostgreSQL | Relational database | Durable business data | Supabase project | SQL basics | [PostgreSQL docs](https://www.postgresql.org/docs/) |
| Supabase | Backend-as-a-service around Postgres | Quick hosted DB, storage, RPC | SQL scripts, `store.py` | SQL, API keys | [Supabase docs](https://supabase.com/docs) |
| pgvector | Postgres extension for vector similarity | Stores embeddings and searches similar chunks | `document_chunks.embedding`, `match_document_chunks` | Embeddings, SQL | [pgvector GitHub](https://github.com/pgvector/pgvector), [Supabase vector columns](https://supabase.com/docs/guides/ai/vector-columns) |
| Ollama | Local model runner | Local embedding generation | `embeddings.py` | Local APIs, models | [Ollama docs](https://docs.ollama.com/) |
| `nomic-embed-text:latest` | Embedding model | Converts text chunks into 768-dimensional vectors | Ollama embedding endpoint | Embeddings | [Ollama model library](https://ollama.com/library/nomic-embed-text) |
| Llama 3.3 70B via Groq | Large language model | Main reasoning/recommendation generation | `GROQ_REASONING_MODEL` | LLM prompting | [Groq models docs](https://console.groq.com/docs/models) |
| Llama 3.1 8B via Groq | Smaller/faster LLM | Memory question answering | `GROQ_FAST_MODEL` | LLM prompting | [Groq docs](https://console.groq.com/docs/overview) |

## 4. Programming Concepts Used

### Language And Backend Concepts

- Module: a file containing code that can be imported. Example: `app.config`.
- Package: a folder with `__init__.py`. Example: `backend/app/services`.
- Type hint: syntax such as `list[str]` that describes expected data types.
- Dataclass: a Python class focused on storing data. `Settings` is a frozen dataclass.
- Decorator: syntax like `@app.get("/health")` that registers a function as a route.
- Function: reusable block of code.
- Class: reusable object blueprint. Example: `PlatformStore`.
- Property: method accessed like an attribute. Example: `store.live_mode`.
- Exception handling: `try/except` blocks used for fallback behavior.
- Caching: `@lru_cache(maxsize=1)` ensures settings are loaded once.
- Async function: `async def ingest_upload` allows awaiting file reads.
- Dependency initialization: services are created once at module import time in `main.py`.

### API Concepts

- HTTP: protocol browsers and servers use to communicate.
- Route/endpoint: URL plus method, such as `GET /health`.
- GET: retrieve data.
- POST: create or trigger something.
- JSON: structured text format used for API payloads.
- FormData: browser format used for file uploads.
- CORS: browser security rule controlling cross-origin calls. Backend enables allowed frontend origins.
- Status code: numeric result like `200`, `400`, `404`.
- OpenAPI/Swagger: FastAPI automatically exposes interactive API docs at `/docs`.

### Frontend Concepts

- Component: React function that returns UI.
- JSX: HTML-like syntax inside JavaScript/TypeScript.
- Props: input passed to components.
- State: values that cause UI to re-render when changed, such as `selected` or `run`.
- Effect: code that runs after rendering, such as initial data fetch in `useEffect`.
- Event handler: function called when a user clicks/types/uploads.
- Conditional rendering: displaying different views based on `activeView`.
- List rendering: using `.map()` to render recommendations or memory cards.
- Client component: `"use client"` means the component runs in the browser.
- Responsive design: CSS/classes adapt layout to screen sizes.

### Architecture Concepts

- Full-stack app: frontend plus backend plus database.
- Layered architecture: UI, API routes, workflow, services, storage.
- Facade pattern: `EnterpriseRetriever` hides retrieval details behind one method.
- Repository/store pattern: `PlatformStore` centralizes persistence and retrieval.
- Fallback mode: app continues without Supabase, Groq, or Ollama.
- State machine: workflow moves through named stages with shared state.
- Human-in-the-loop: user reviews AI recommendations before accepting/rejecting.
- Explainability: recommendation includes rationale and evidence.
- Configuration by environment: keys/URLs are not hardcoded.

### Database Concepts

- Table: structured collection of rows.
- Primary key: unique row identifier.
- Foreign key: link between tables.
- JSONB: PostgreSQL JSON storage type.
- Index: data structure that speeds up queries.
- RPC: remote procedure call. Supabase exposes SQL functions like API calls.
- Vector column: database column storing numeric embedding arrays.
- Similarity search: retrieve nearest vectors to a query vector.
- Upsert: insert or update if already exists.

### Testing And Deployment Concepts

This project includes lint/build scripts but no dedicated backend tests or frontend tests.

Relevant concepts to learn:

- Unit tests: test one function/class.
- Integration tests: test multiple pieces together.
- End-to-end tests: simulate real user flows.
- CI: automated checks on every commit/PR.
- Deployment: running backend/frontend/database in production.
- Observability: logs, metrics, traces, and error reporting.

## 5. AI Concepts Used

### LLM

A large language model predicts and generates text. Flow360 uses Groq-hosted Llama models for:

- Business analysis JSON.
- Recommendation JSON.
- Memory question answers.

Code locations:

- `backend/app/services/groq_client.py`
- `backend/app/agents/workflow.py`
- `_answer_memory_query()` in `backend/app/main.py`

### Prompting

A prompt is the instruction and context sent to the model. Flow360 uses:

- A system message: tells the model its role and output rules.
- A user message: includes interaction text, analysis, or retrieved evidence.

Example: the analysis prompt asks for strict JSON with `account_health`, `urgency_score`, `risks`, `opportunities`, `missing_information`, and `decision_points`.

### Structured Output

Structured output means asking the model to return machine-readable JSON, not free-form prose. Flow360 parses JSON in `GroqRouter.complete_json()`.

Why it matters:

- The UI needs predictable fields.
- Recommendations must become `Recommendation` objects.
- Invalid JSON must be handled safely.

### Embeddings

An embedding is a list of numbers representing text meaning. Similar text should have similar vectors.

Flow360 uses embeddings for retrieval:

1. Break document into chunks.
2. Embed each chunk.
3. Store chunk vector in `document_chunks.embedding`.
4. Embed the search query.
5. Find chunks whose vectors are closest to the query vector.

### Vector Database

A vector database stores embeddings and supports similarity search. Here, PostgreSQL plus pgvector plays that role. Supabase hosts the Postgres database.

### Retrieval

Retrieval means finding relevant context before asking the LLM to reason. Flow360 retrieves account, candidate, policy, and playbook evidence.

Live retrieval path:

`EnterpriseRetriever.search()` -> `PlatformStore.retrieve_context()` -> Supabase RPC `match_document_chunks`.

Fallback retrieval path:

`PlatformStore._keyword_search()` scores chunks by overlapping terms.

### RAG

RAG is retrieval augmented generation. Flow360 includes RAG but is not only RAG. It adds:

- Planner orchestration.
- Business-specific analysis.
- Ranked next best actions.
- Human review.
- Persistent memory.
- Agent trace.

### Agents

An agent is a software component that uses instructions, tools, state, and sometimes an LLM to complete a task. In this project, agents are implemented as workflow nodes rather than separate autonomous processes.

### Planner Agent

The planner chooses the workflow steps. In this MVP the plan is fixed, but the architecture allows dynamic routing later.

### Memory

Memory means stored information that future runs can use.

Flow360 memory types:

- Raw memory: original documents/interactions.
- Semantic memory: embedded chunks for retrieval.
- Episodic memory: events and feedback, such as approved/rejected recommendations.
- Profile memory: stable account summaries.
- Rule memory: business rules and policies.

### Confidence

Confidence is a numeric score shown to users. In this MVP, confidence is model-provided or fallback-provided, then clamped to 0-100. It is not statistically calibrated.

### Guardrails

Guardrails are rules that constrain AI behavior. Flow360 has light guardrails:

- Prompts ask for strict JSON.
- Pydantic validates output shape.
- Priority and confidence are normalized.
- Fallbacks are used if LLM output fails.
- Human review is required before accepting actions.

Missing production guardrails:

- No policy engine.
- No hallucination scoring.
- No source-required enforcement beyond prompt wording.
- No prompt injection defenses.
- No model output audit pipeline.

### Context Window And Tokenization

Tokenization is how text is split into model-readable units. The context window is the maximum amount of text the model can consider at once.

Flow360 does not directly manage token counts. It limits context indirectly by:

- Chunking documents.
- Retrieving only top `k` chunks.
- Sending summarized evidence JSON to the LLM.

### Streaming And Tool Calling

Streaming means sending model output incrementally as it is generated. Tool calling means the model decides to call external tools. This project does not implement either. The workflow calls tools/services in normal Python code.

## 6. Learning Roadmap

| Order | Topic | Why here | Time | Prerequisites | Difficulty | Practice project | Resources |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Web basics: HTTP, client/server, JSON | Everything depends on request/response flow | 4-6 hours | Basic computer literacy | Easy | Build a tiny page that calls a public API | [MDN client-server](https://developer.mozilla.org/en-US/docs/Learn_web_development/Extensions/Server-side/First_steps/Client-Server_overview) |
| 2 | Git and project structure | You need to navigate files safely | 3-5 hours | None | Easy | Create a repo with README, src, docs | [Git book](https://git-scm.com/book/en/v2) |
| 3 | Python basics | Backend is Python | 1-2 weeks | Programming basics helpful | Easy-medium | CLI that reads a text file and summarizes word counts | [Python tutorial](https://docs.python.org/3/tutorial/) |
| 4 | Type hints and Pydantic | Backend models depend on typed data | 1-2 days | Python basics | Medium | Validate a JSON contact form with Pydantic | [Pydantic docs](https://docs.pydantic.dev/latest/) |
| 5 | FastAPI | Backend routes are FastAPI | 3-5 days | Python, HTTP, JSON | Medium | Build CRUD API for notes | [FastAPI tutorial](https://fastapi.tiangolo.com/tutorial/) |
| 6 | JavaScript fundamentals | Frontend runtime | 1-2 weeks | HTML/CSS | Medium | Interactive todo list | [MDN JS](https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Scripting) |
| 7 | TypeScript | Frontend uses strict TypeScript | 3-5 days | JavaScript | Medium | Convert todo app to TypeScript | [TypeScript handbook](https://www.typescriptlang.org/docs/) |
| 8 | React | Dashboard is React | 1-2 weeks | JS/TS, HTML/CSS | Medium | Build a tabbed dashboard with mock data | [React Learn](https://react.dev/learn) |
| 9 | Next.js App Router | Routes/layouts use Next.js | 3-5 days | React | Medium | Two-page app with shared layout and API calls | [Next.js docs](https://nextjs.org/docs) |
| 10 | Tailwind CSS | UI styling is Tailwind-heavy | 2-4 days | CSS basics | Easy-medium | Recreate the dashboard cards responsively | [Tailwind docs](https://tailwindcss.com/docs) |
| 11 | SQL and PostgreSQL | Supabase schema is SQL | 1-2 weeks | Data basics | Medium | Build tables for accounts, contacts, notes | [PostgreSQL docs](https://www.postgresql.org/docs/) |
| 12 | Supabase | Hosted database and RPC layer | 3-5 days | SQL, API keys | Medium | Store notes in Supabase and query them from FastAPI | [Supabase docs](https://supabase.com/docs) |
| 13 | Embeddings and vector search | Retrieval depends on vectors | 4-7 days | Python, basic linear algebra helpful | Medium-hard | Embed documents and search by semantic query | [Supabase vector docs](https://supabase.com/docs/guides/ai/vector-columns), [pgvector](https://github.com/pgvector/pgvector) |
| 14 | RAG | Flow360 retrieves evidence before reasoning | 1 week | Embeddings, LLM basics | Medium-hard | Build a document Q&A endpoint | [LlamaIndex RAG docs](https://developers.llamaindex.ai/python/framework/) |
| 15 | LLM prompting and structured outputs | Analysis/recommendations depend on JSON prompting | 4-7 days | RAG basics | Medium | Ask an LLM to return validated JSON tasks | [Groq docs](https://console.groq.com/docs/overview) |
| 16 | Agent workflows and LangGraph | Main differentiator of project | 1 week | Python, LLMs, state machines | Hard | Build a 3-node research workflow: plan, retrieve, summarize | [LangGraph docs](https://langchain-ai.github.io/langgraph/) |
| 17 | Testing | Needed before production changes | 1 week | App understanding | Medium | Add tests for chunking, retrieval fallback, review memory | [FastAPI testing](https://fastapi.tiangolo.com/tutorial/testing/) |
| 18 | Deployment and security | Production readiness | 1-2 weeks | Full-stack basics | Hard | Deploy frontend, backend, Supabase with env vars | [Next deploy docs](https://nextjs.org/docs/app/building-your-application/deploying), [FastAPI deployment](https://fastapi.tiangolo.com/deployment/) |

## 7. Code Walkthrough From Entry Point To Completion

### Backend Startup Walkthrough

1. Developer runs:

   ```powershell
   uvicorn app.main:app --reload --app-dir backend --port 8000
   ```

2. Uvicorn imports `app.main`.
3. `main.py` imports `Flow360Workflow`, settings, demo data, Pydantic models, and services.
4. `settings = get_settings()` loads:
   - Server mode.
   - Allowed CORS origins.
   - Groq keys and models.
   - Supabase URL and keys.
   - Ollama URL and embedding model.
   - Embedding dimension.
5. `embeddings = EmbeddingService(settings)` prepares an embedding provider.
6. `store = PlatformStore(settings, embeddings)`:
   - Initializes local in-memory containers.
   - Attempts Supabase connection.
   - Seeds demo memory.
   - Seeds demo documents and chunks.
7. `llm = GroqRouter(settings)` prepares LLM calls.
8. `workflow = Flow360Workflow(settings, store, llm)`:
   - Creates `EnterpriseRetriever`.
   - Builds a LangGraph state graph if import succeeds.
   - Falls back to manually calling nodes if LangGraph is unavailable.
9. `app = FastAPI(...)` creates the API server.
10. CORS middleware is added.
11. Route functions are registered.

### `/agent/run` Walkthrough

1. Frontend calls `POST /agent/run` with:
   - `account_id`.
   - `interaction`.
   - `objective`.
2. FastAPI validates the body as `AgentRunRequest`.
3. `workflow.run(payload)` creates initial state.
4. Planner node writes a five-step plan.
5. Ingestion node stores the interaction through `store.ingest_text()`.
6. `ingest_text()`:
   - Creates a document id.
   - Chunks text.
   - Embeds each chunk.
   - Writes to Supabase if possible.
   - Otherwise writes to local memory.
7. Retrieval node builds a search query from objective plus interaction.
8. Retriever calls store retrieval.
9. Store tries Supabase vector RPC:
   - Embed query.
   - Call `match_document_chunks`.
   - Convert rows to `Evidence`.
10. If Supabase fails, store performs keyword search.
11. Analysis node sends retrieved context to Groq.
12. If Groq fails or is not configured, fallback analysis is used.
13. Recommendation node sends analysis and evidence to Groq.
14. Raw recommendation JSON is normalized:
   - Priority is restricted to `critical`, `high`, `medium`, `low`.
   - Confidence is converted to int and clamped 0-100.
   - Evidence indexes are converted to actual `Evidence` objects.
15. Memory node prepares memory update summaries.
16. Workflow creates `AgentRunResult`.
17. Store saves the run.
18. Store saves recommendations.
19. FastAPI returns the result.
20. Frontend updates state and renders recommendations, trace, analysis, and evidence.

### `/recommendations/{id}/review` Walkthrough

1. User clicks Approve or Reject.
2. Frontend calls `reviewRecommendation(id, decision)`.
3. Backend validates `RecommendationReviewRequest`.
4. Store creates a review record.
5. In-memory recommendation status is updated if present.
6. Supabase recommendation row and feedback row are updated if available.
7. `_write_feedback_memory()` creates an episodic memory card.
8. Frontend optimistically updates selected recommendation and memory list.

### `/memory/query` Walkthrough

1. User asks a question in Ask Memory.
2. Backend loads memory cards for the account.
3. Backend retrieves evidence for the question.
4. If Groq is disabled, a fallback answer is generated from the strongest memory/evidence line.
5. If Groq is enabled, it answers using only provided memory/evidence.
6. Backend returns answer, confidence, memory used, evidence used, and mode.

## 8. Design Decisions And Alternatives

### Domain: Staffing Operations

Why chosen:

- Concrete business stakes: urgent roles, compliance, rates, renewal risk.
- Easy to show success metrics: SLA risk, approval speed, renewal confidence.
- Rich enough for multiple knowledge sources.

Alternatives:

- SaaS sales: good for renewal/upsell recommendations.
- Customer success: good for churn risk and playbooks.
- Energy field service: good for dispatch and safety rules.

Staffing is strong for a hackathon because the decision points are immediate and evidence is easy to explain.

### FastAPI Backend

Why chosen:

- Minimal boilerplate.
- Strong Python AI ecosystem.
- Pydantic validation.
- Built-in Swagger docs.

Alternatives:

- Node/Express: simpler if the whole team is JavaScript-focused.
- Django: stronger built-in admin/auth, heavier for this prototype.
- Flask: lighter, but less built-in validation.

### Next.js Frontend

Why chosen:

- Polished React app quickly.
- File-based routes.
- Good TypeScript support.
- Easy deployment path through Vercel.

Alternatives:

- Vite React: simpler for pure client apps.
- Remix: strong web fundamentals and forms.
- Plain HTML/CSS/JS: less tooling but harder for complex state.

### Supabase + pgvector

Why chosen:

- Postgres, vector search, storage, and API in one stack.
- Good for hackathon setup.
- Familiar SQL model for business data.

Alternatives:

- Pinecone/Qdrant/Weaviate for dedicated vector search.
- MongoDB Atlas Vector Search for document-oriented storage.
- Local SQLite plus vector extension for offline demo.

Supabase is a balanced choice because this platform needs both relational business data and vector retrieval.

### Ollama For Embeddings

Why chosen:

- Local embeddings reduce external dependency for indexing.
- Keeps embedding cost low.
- `nomic-embed-text` fits 768-dimensional pgvector schema.

Alternatives:

- OpenAI embeddings: high-quality hosted embeddings.
- Cohere embeddings: strong retrieval models.
- Hugging Face sentence-transformers locally.

### Groq For LLM Inference

Why chosen:

- Fast hosted inference.
- Easy SDK.
- Good for live demos where latency matters.
- Key rotation supports multiple API keys.

Alternatives:

- OpenAI/Anthropic/Gemini: strong reasoning APIs and tool ecosystems.
- Local Ollama chat models: offline, but slower/weaker depending on hardware.

### LangGraph For Workflow

Why chosen:

- Explicit graph is easy to explain to judges.
- Each stage has a named responsibility.
- State transitions are visible.

Alternatives:

- Plain Python functions: simpler and enough for current linear flow.
- Celery/Temporal: better for long-running production workflows.
- CrewAI/AutoGen: more autonomous multi-agent style, potentially harder to control.

For this MVP, LangGraph is used conservatively: the graph is linear. That is good for understandability, but not yet a dynamic planner.

### Fallback Mode

Why chosen:

- Hackathon demos often suffer from missing keys, network problems, or service outages.
- The app remains usable without Supabase/Groq/Ollama.

Tradeoff:

- Fallback can hide integration bugs.
- Developers must test live mode separately.

### Human Review

Why chosen:

- Matches PDF requirement.
- Keeps AI from directly executing business actions.
- Creates memory from reviewer feedback.

Alternative:

- Fully automated action execution. Not appropriate here without auth, permissions, audit logs, and integrations.

## 9. Things To Study Outside This Project

This project depends on several ideas it does not fully teach:

- Staffing business processes: requisitions, credentialing, rate cards, SLAs, renewals.
- Healthcare compliance basics: license verification, background checks, facility requirements.
- CRM concepts: account, contact, stakeholder, opportunity, activity history.
- SQL schema design: normalization, constraints, indexes, migrations.
- Authentication and authorization: login, roles, permissions, JWTs, session cookies.
- Secrets management: keeping API keys out of code.
- Production API design: pagination, idempotency, error codes, rate limiting.
- Prompt injection and AI security.
- Evaluation of AI systems: retrieval metrics, recommendation quality, human feedback loops.
- Observability: structured logging, traces, metrics, dashboards.
- Deployment: Vercel, containers, cloud networking, environment-specific configuration.
- Accessibility: keyboard navigation, ARIA, contrast, focus states.
- Data privacy: PII handling, retention, audit trails.

## 10. Things To Improve Later

### Backend

- Add authentication and role-based authorization.
- Add real multi-tenant account isolation.
- Add tests for store fallback, Supabase retrieval, JSON parsing, and workflow output.
- Move service initialization into FastAPI lifespan handlers.
- Add structured logging and request IDs.
- Return typed response models on routes.
- Stop swallowing all exceptions silently; log them safely.
- Delete temporary DOC/DOCX files after extraction.
- Add pagination to recommendation and memory endpoints.
- Add background ingestion for large files.
- Add better file parsing for CSV, PDF, DOCX, and emails.
- Add real memory update persistence from `_memory_node`, not only review feedback.
- Add calibrated confidence scoring instead of model-provided confidence.

### AI

- Add prompt injection defenses for uploaded documents.
- Require every recommendation to cite evidence.
- Evaluate retrieval quality with test questions.
- Evaluate recommendation quality with expected action rubrics.
- Add observability for prompts, model outputs, token usage, and latency.
- Add retry/backoff for Groq and Ollama calls.
- Add model/provider abstraction if multiple LLM providers are needed.
- Add streaming for long-running planner runs.
- Add real dynamic planning/branching in LangGraph.

### Database

- Add migrations managed by a tool instead of loose SQL scripts.
- Add Row Level Security policies in Supabase.
- Add created/updated triggers.
- Add indexes tuned to actual query patterns.
- Store uploaded file paths in Supabase Storage.
- Add vector re-indexing jobs.
- Add separate tables for memory events vs memory summaries.

### Frontend

- Add loading/error states per panel.
- Add tests for dashboard state transitions.
- Add route-level error boundaries.
- Add accessible keyboard flows for tabs and action buttons.
- Add empty states for no recommendations/evidence/memory.
- Add toast notifications for review and upload outcomes.
- Add real progress updates while agent nodes execute.
- Add dark/light theme only if product needs it.

### Product

- Add configurable business rules.
- Add integrations with real CRM/ATS/email/calendar systems.
- Add audit trail for accepted/rejected actions.
- Add action execution workflows, such as creating tasks or sending drafts.
- Add admin UI for adding new domains and agent workflows.
- Add measurable outcomes: time-to-fill, SLA breach reduction, renewal risk movement.

## Key Unclear Or Incomplete Areas

These are places where the code does not fully prove the intended behavior:

- The planner is not dynamic yet; it always uses the same five-step plan.
- `business_rules`, `contacts`, `job_reqs`, and `candidates` are seeded in SQL but not heavily used by live backend queries.
- Supabase Storage bucket is created, but upload storage paths are not used by the backend.
- No authentication is implemented.
- No automated tests are present.
- Confidence scores are not calibrated.
- Streaming and LLM tool calling are not implemented.
- The frontend and backend duplicate fallback demo data.
- The backend falls back silently on many exceptions, which is demo-friendly but makes debugging harder.

## Quick Mental Model

If you remember only one thing:

Flow360 is a decision workflow application. It takes business context, retrieves supporting evidence, asks an LLM to reason in a structured way, turns that into typed recommendations, shows them in a dashboard, requires human review, and stores feedback as memory.

The central path is:

```text
Frontend dashboard
  -> FastAPI route
  -> Flow360Workflow
  -> PlatformStore retrieval/memory
  -> Groq reasoning
  -> Recommendation models
  -> Human review
  -> Episodic memory
```

## Source Links Used For Technology References

- [FastAPI documentation](https://fastapi.tiangolo.com/)
- [Uvicorn documentation](https://www.uvicorn.org/)
- [Pydantic documentation](https://docs.pydantic.dev/latest/)
- [React Learn](https://react.dev/learn)
- [Next.js documentation](https://nextjs.org/docs)
- [TypeScript documentation](https://www.typescriptlang.org/docs/)
- [Tailwind CSS documentation](https://tailwindcss.com/docs)
- [Supabase documentation](https://supabase.com/docs)
- [Supabase vector columns](https://supabase.com/docs/guides/ai/vector-columns)
- [pgvector repository](https://github.com/pgvector/pgvector)
- [PostgreSQL documentation](https://www.postgresql.org/docs/)
- [LlamaIndex documentation](https://developers.llamaindex.ai/python/framework/)
- [LangGraph documentation](https://langchain-ai.github.io/langgraph/)
- [Groq documentation](https://console.groq.com/docs/overview)
- [Ollama documentation](https://docs.ollama.com/)
- [Lucide React documentation](https://lucide.dev/guide/react)
- [MDN client-server overview](https://developer.mozilla.org/en-US/docs/Learn_web_development/Extensions/Server-side/First_steps/Client-Server_overview)
- [MDN CORS guide](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS)
