# Run Planner Request Trace

This document walks one complete request from the moment the user clicks **Run Planner** until recommendations appear in the UI.

Scope:

- Frontend click handler.
- Frontend API wrapper.
- FastAPI route.
- Agent workflow.
- Store/retrieval/embedding/LLM helpers.
- Backend response persistence.
- Frontend state update and render.

It assumes the backend and frontend have already started. Startup-time construction matters, so it is included briefly before the click path.

## 0. Objects That Already Exist Before The Click

### `backend/app/main.py:18` - module-level `settings = get_settings()`

Why it exists:

- Loads configuration once when the FastAPI app is imported.
- Gives every backend service the same configuration object.

Why this module:

- `main.py` is the composition root. A composition root is the place where application-level objects are wired together.

Pattern:

- Dependency composition / application bootstrap.

Data transformation:

- Environment variables become a typed `Settings` object.

Alternative:

- Use FastAPI dependency injection per request.
- The developers likely avoided that because this is a compact hackathon backend and shared services are simpler.

What breaks if removed:

- `EmbeddingService`, `PlatformStore`, `GroqRouter`, and `Flow360Workflow` cannot be constructed.

### `backend/app/main.py:19` - `EmbeddingService(settings)`

Why it exists:

- Centralizes text-to-vector conversion.

Why this module:

- Embeddings are infrastructure, not route logic or agent logic.

Pattern:

- Service object / adapter around Ollama.

Data transformation:

- Later transforms `str` text into `list[float]` embedding vectors.

Alternative:

- Call Ollama directly from `store.py`.
- They likely avoided that to keep storage code independent from embedding-provider details.

What breaks if removed:

- Ingestion cannot create embeddings.
- Supabase vector retrieval cannot work.

### `backend/app/main.py:20` - `PlatformStore(settings, embeddings)`

Why it exists:

- Centralizes persistence, retrieval, fallback memory, runs, recommendations, and feedback.

Why this module:

- Storage should not be scattered across routes and agents.

Pattern:

- Repository pattern / gateway pattern.

Data transformation:

- Converts model objects and raw text into database rows or in-memory dictionaries/lists.

Alternative:

- Put database calls directly in workflow nodes.
- They likely avoided that because it would tightly couple agent orchestration to Supabase.

What breaks if removed:

- No ingestion, retrieval, saved runs, saved recommendations, or dashboard state.

### `backend/app/main.py:21` - `GroqRouter(settings)`

Why it exists:

- Encapsulates Groq LLM calls, key rotation, and JSON parsing.

Why this module:

- LLM provider integration is infrastructure. Agents should ask for completion, not know SDK mechanics.

Pattern:

- Adapter / gateway.

Data transformation:

- Later transforms prompt strings into generated text or parsed JSON.

Alternative:

- Use LangChain model wrappers directly inside nodes.
- They likely avoided that because the app needs explicit fallback and API-key rotation.

What breaks if removed:

- Live LLM analysis and recommendations stop working. Fallbacks could still be hardcoded, but workflow code expects this object.

### `backend/app/main.py:22` - `Flow360Workflow(settings, store, llm)`

Why it exists:

- Owns the planner-led multi-step business process.

Why this module:

- Keeps orchestration separate from HTTP routes and storage.

Pattern:

- Workflow orchestration / state machine.

Data transformation:

- Later transforms `AgentRunRequest` into `AgentRunResult`.

Alternative:

- One giant `/agent/run` route.
- They likely avoided that because the hackathon specifically asks for planner/agent architecture.

What breaks if removed:

- `POST /agent/run` has nothing to execute.

## 1. User Clicks Run Planner

### `frontend/src/components/flow-dashboard.tsx:668` - `FlowDashboard` render return

The header contains:

```tsx
<button onClick={handleRunPlanner}>Run Planner</button>
```

Why it exists:

- Connects the user's click to the planner execution.

Why this module:

- `FlowDashboard` owns the dashboard state and user interactions.

Pattern:

- React container component: UI and state orchestration for this screen live together.

Data transformation:

- No data transformation yet. This wires a browser click event to a function.

Alternative:

- Put the button in a child component and pass `onRunPlanner` as a prop.
- They likely kept it local because the dashboard is a single-file prototype.

What breaks if removed:

- The user has no visible way to trigger a planner run from the dashboard header.

### `frontend/src/components/flow-dashboard.tsx:124` - `handleRunPlanner()`

Call path:

```tsx
async function handleRunPlanner() {
  setIsRunning(true);
  const result = await runPlanner(interaction);
  setRun(result);
  if (result.recommendations.length > 0) {
    setSelected(result.recommendations[0]);
  }
  setActiveView("command");
  setIsRunning(false);
}
```

Why it exists:

- Coordinates the UI behavior around a planner run:
  - Shows loading.
  - Sends current interaction text to backend.
  - Stores returned run result.
  - Selects the top recommendation.
  - Returns user to the command view.

Why this module:

- It mutates dashboard-specific React state, so it belongs in the dashboard component.

Pattern:

- UI controller / event handler.

Data transformation:

- Input: current `interaction` string from React state.
- Output: backend `AgentRunResult` becomes React state:
  - `run`
  - `selected`
  - `activeView`
  - `isRunning`

Alternative:

- Use a data-fetching library like React Query or SWR.
- They likely avoided that to reduce dependencies and keep the hackathon code easy to follow.

What breaks if removed:

- Clicking the button cannot call the backend or update the UI with recommendations.

## 2. Frontend API Layer

### `frontend/src/lib/api.ts:39` - `runPlanner(interaction)`

Call path:

```ts
export async function runPlanner(interaction: string): Promise<AgentRunResult> {
  try {
    return await request<AgentRunResult>("/agent/run", {
      method: "POST",
      body: JSON.stringify({
        account_id: "acct-northstar-health",
        interaction,
        objective: "Recommend the next best actions for the account team.",
      }),
    });
  } catch {
    return fallbackRun;
  }
}
```

Why it exists:

- Gives the UI a single typed function for running the planner.
- Hides URL paths, HTTP method, JSON body shape, and fallback behavior from the component.

Why this module:

- `api.ts` is the frontend API gateway. Components should not duplicate `fetch` details.

Pattern:

- API client / gateway.

Data transformation:

- Converts a plain `interaction: string` into a JSON request body:
  - `account_id`
  - `interaction`
  - `objective`
- Converts JSON response into TypeScript type `AgentRunResult`.
- On error, transforms failure into `fallbackRun`.

Alternative:

- Call `fetch()` directly in `handleRunPlanner`.
- They likely avoided that because many dashboard actions need backend calls and consistent fallback behavior.

What breaks if removed:

- `handleRunPlanner()` cannot call the backend through the current abstraction.

### `frontend/src/lib/api.ts:6` - `request<T>(path, init)`

Call path:

```ts
async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  if (!response.ok) {
    throw new Error(`Request failed: ${response.status}`);
  }
  return response.json() as Promise<T>;
}
```

Why it exists:

- Centralizes common JSON request behavior.

Why this module:

- It is shared infrastructure for all frontend API calls.

Pattern:

- Generic helper / HTTP gateway.

Data transformation:

- Joins `API_URL` and path.
- Adds JSON headers.
- Converts HTTP response body into typed JSON.
- Converts non-2xx HTTP statuses into thrown errors.

Alternative:

- Use Axios.
- Use generated OpenAPI client.
- They likely avoided both because `fetch` is built in and this is a small API.

What breaks if removed:

- `runPlanner`, `getDashboardState`, `reviewRecommendation`, and `askMemory` lose their shared request implementation.

## 3. FastAPI Route

### `backend/app/main.py:74` - `@app.post("/agent/run")`

Why it exists:

- Registers an HTTP POST endpoint at `/agent/run`.

Why this module:

- `main.py` defines the public API surface.

Pattern:

- Controller route / HTTP adapter.

Data transformation:

- FastAPI maps an incoming HTTP request to a Python function call.

Alternative:

- Put routes in separate router files like `routes/agent.py`.
- They likely kept routes in `main.py` because the API is small.

What breaks if removed:

- The frontend receives 404 for planner requests.

### `backend/app/main.py:75` - `run_agent(payload: AgentRunRequest)`

Call path:

```py
def run_agent(payload: AgentRunRequest):
    return workflow.run(payload)
```

Why it exists:

- Converts HTTP request handling into workflow execution.

Why this module:

- The route boundary belongs in `main.py`; business orchestration belongs in `workflow.py`.

Pattern:

- Thin controller.

Data transformation:

- FastAPI/Pydantic transform raw JSON into `AgentRunRequest`.
- The function returns `AgentRunResult`, which FastAPI serializes to JSON.

Alternative:

- Inline all workflow code inside the route.
- They likely avoided that to keep API and agent orchestration separate.

What breaks if removed:

- The endpoint cannot execute the planner.

## 4. Workflow Entry

### `backend/app/agents/workflow.py:38` - `Flow360Workflow.run(request)`

Why it exists:

- Defines the end-to-end planner execution contract.
- Turns an `AgentRunRequest` into an `AgentRunResult`.

Why this module:

- The workflow is the core domain process. It should be independent of HTTP and UI.

Pattern:

- Application service / workflow orchestrator / state machine runner.

Data transformation:

- Input: `AgentRunRequest`.
- Creates `FlowState`:
  - `run_id`: generated UUID-like id.
  - `account_id`: copied from request.
  - `account_name`: demo lookup or fallback to account id.
  - `objective`: copied from request.
  - `interaction`: request interaction or demo interaction.
  - `agent_trace`: empty list.
- Runs either compiled LangGraph graph or manual node sequence.
- Converts final state into `AgentRunResult`.
- Persists run and recommendations.

Alternative:

- Let each route call nodes directly.
- Use a queue/background worker.
- They likely chose synchronous execution because the demo needs immediate results and the graph is short.

What breaks if removed:

- There is no single reliable way to run planner logic.

### `backend/app/agents/workflow.py:86` - `_build_graph()`

Why it exists:

- Creates the LangGraph representation of the workflow.

Why this module:

- Graph construction belongs with workflow node definitions.

Pattern:

- State machine / directed acyclic graph.

Data transformation:

- Python node methods become named graph nodes.
- Edges define order:
  - planner -> ingestion -> retrieval -> analysis -> recommendation -> memory -> END.

Alternative:

- Do not use LangGraph; just call functions in order.
- The code actually supports that fallback.
- They likely used LangGraph because the problem statement asks for planner-based agent orchestration.

What breaks if removed:

- LangGraph orchestration is unavailable, but manual fallback in `run()` can still execute. The platform story becomes weaker.

## 5. Planner Node

### `backend/app/agents/workflow.py:123` - `_planner_node(state)`

Why it exists:

- Establishes the plan for the run.

Why this module:

- Planning is one agent responsibility in the workflow.

Pattern:

- Planner agent node.

Data transformation:

- Adds `plan: list[str]` to state.
- Appends an `AgentStep` trace entry through `_append_trace()`.

Alternative:

- Ask an LLM to dynamically choose steps.
- They likely avoided that because deterministic flow is safer for a hackathon demo.

What breaks if removed:

- The workflow loses the explicit planner step required by the challenge.
- Agent trace would start without a plan.

### `backend/app/agents/workflow.py:108` - `_append_trace(state, name, summary, artifacts)`

Why it exists:

- Provides one consistent way to add trace entries for UI explanation.

Why this module:

- Trace entries are workflow-level artifacts, not storage or HTTP concerns.

Pattern:

- Helper method / audit trail builder.

Data transformation:

- Reads existing `agent_trace`.
- Creates an `AgentStep` with timestamps, status, summary, and artifacts.
- Returns a new state dict containing the updated trace.

Alternative:

- Each node manually appends dictionaries.
- They likely avoided that to keep trace shape consistent and validated by Pydantic.

What breaks if removed:

- Nodes cannot consistently record the agent trace displayed in the UI.

## 6. Ingestion Node

### `backend/app/agents/workflow.py:133` - `_ingestion_node(state)`

Why it exists:

- Captures the current customer interaction as memory/retrieval material.

Why this module:

- It is an agent responsibility: turn interaction text into stored context.

Pattern:

- Ingestion agent node.

Data transformation:

- Reads `state["interaction"]`.
- Calls `store.ingest_text(...)`.
- Stores interaction as a document and chunks.
- Adds trace artifacts such as `customer_interaction` and `deadline_signal`.

Alternative:

- Only use the interaction in the prompt without storing it.
- They likely stored it because the platform requirement includes memory and future learning.

What breaks if removed:

- The current interaction is not persisted or indexed.
- Future retrieval/memory cannot include this interaction.

### `backend/app/services/store.py:70` - `PlatformStore.ingest_text(account_id, title, content, source_type)`

Why it exists:

- Handles document creation, chunking, embedding, and persistence.

Why this module:

- The store owns storage decisions: Supabase vs in-memory fallback.

Pattern:

- Repository method with fallback strategy.

Data transformation:

- Creates `document_id`.
- Converts raw content into chunks via `chunk_text()`.
- Builds document row:
  - id
  - account id
  - title
  - source type
  - content
  - created timestamp
- For each chunk:
  - creates chunk id.
  - stores chunk index/content.
  - embeds chunk into vector.
  - stores metadata.
- Returns `IngestResponse`.

Alternative:

- Use a background ingestion job.
- Use LlamaIndex vector store directly.
- They likely avoided both because synchronous local ingestion is easier to demo and debug.

What breaks if removed:

- Text intake, demo ingestion, upload ingestion, and planner ingestion fail.

### `backend/app/services/llamaindex_adapter.py:6` - `chunk_text(text, chunk_size=850, chunk_overlap=120)`

Why it exists:

- Breaks long documents into retrieval-sized chunks.

Why this module:

- Chunking is an adapter around LlamaIndex with local fallback.

Pattern:

- Adapter with graceful fallback.

Data transformation:

- Normalizes whitespace.
- If LlamaIndex is available:
  - Uses `SentenceSplitter`.
  - Returns sentence-aware chunks.
- If not:
  - Slices text into overlapping character windows.

Alternative:

- Store whole documents only.
- They likely avoided that because large documents reduce retrieval precision and can overflow LLM context.

What breaks if removed:

- Ingestion cannot create `document_chunks`.
- Retrieval loses granular evidence snippets.

### `backend/app/services/embeddings.py:16` - `EmbeddingService.embed(text)`

Why it exists:

- Produces a vector for document chunks and search queries.

Why this module:

- Embedding-provider details are isolated from storage and workflow.

Pattern:

- Provider adapter / fallback strategy.

Data transformation:

- Input: text string.
- Attempts HTTP POST to Ollama:
  - URL: `{OLLAMA_BASE_URL}/api/embeddings`
  - JSON: model and prompt.
- If Ollama returns an embedding, converts all values to floats and fits dimension.
- If Ollama fails, returns deterministic hash embedding.

Alternative:

- Fail hard when Ollama is unavailable.
- Use hosted embeddings only.
- They likely chose fallback because demo reliability matters.

What breaks if removed:

- No vectors for chunks or queries; vector search stops working.

### `backend/app/services/embeddings.py:33` - `_fit_dimension(embedding)`

Why it exists:

- Ensures embeddings match database schema dimension.

Why this module:

- Dimension normalization is part of embedding service responsibility.

Pattern:

- Normalization helper.

Data transformation:

- If vector length equals `settings.embedding_dim`, returns unchanged.
- If too long, truncates.
- If too short, pads with zeroes.

Alternative:

- Require exact model dimension and throw an error.
- They likely avoided that because model/provider changes during demos can otherwise break ingestion.

What breaks if removed:

- Supabase insert can fail if vector length differs from `vector(768)`.

### `backend/app/services/embeddings.py:41` - `_deterministic_embedding(text)`

Why it exists:

- Provides a stable fallback vector when Ollama is down.

Why this module:

- It is an embedding fallback, not storage logic.

Pattern:

- Null-object-like fallback / deterministic stub.

Data transformation:

- Hashes text with SHA-256.
- Repeats digest bytes to requested dimension.
- Converts bytes to floats around zero.
- Normalizes vector length.

Alternative:

- Return all zeroes.
- They likely avoided zeroes because every document would become equally similar.

What breaks if removed:

- Without Ollama, ingestion and retrieval would fail instead of falling back.

## 7. Retrieval Node

### `backend/app/agents/workflow.py:144` - `_retrieval_node(state)`

Why it exists:

- Retrieves enterprise context before analysis.

Why this module:

- Retrieval is one agent responsibility in the planner flow.

Pattern:

- Retrieval agent node.

Data transformation:

- Concatenates objective and interaction into a query string.
- Calls `self.retriever.search(...)`.
- Adds `retrieved_context: list[Evidence]` to state.
- Adds trace with top source names.

Alternative:

- Put all documents into the LLM prompt.
- They likely avoided that because it does not scale and makes evidence less targeted.

What breaks if removed:

- Analysis and recommendations lose supporting evidence.
- UI evidence sections become empty or weak.

### `backend/app/services/retrieval.py:19` - `EnterpriseRetriever.search(query, account_id, top_k)`

Why it exists:

- Provides a retrieval boundary for agent code.

Why this module:

- Agents should request "enterprise context", not know whether it comes from Supabase, keyword search, or another retriever.

Pattern:

- Facade pattern.

Data transformation:

- Passes query/account/top_k through to `PlatformStore.retrieve_context()`.

Alternative:

- Call store directly from `_retrieval_node`.
- They likely added this small facade to make retrieval architecture explicit for the platform story.

What breaks if removed:

- Current workflow constructor expects `EnterpriseRetriever`; retrieval call path must be rewritten.

### `backend/app/services/store.py:125` - `PlatformStore.retrieve_context(query, account_id, top_k)`

Why it exists:

- Retrieves relevant chunks as `Evidence`.

Why this module:

- Store owns database access and fallback retrieval.

Pattern:

- Repository query method / strategy fallback.

Data transformation:

- Live path:
  - Embeds query with `EmbeddingService.embed()`.
  - Calls Supabase RPC `match_document_chunks`.
  - Converts rows into `Evidence` models.
- Fallback path:
  - Calls `_keyword_search()`.

Alternative:

- Let LlamaIndex own retrieval end to end.
- They likely avoided that because Supabase RPC plus Pydantic evidence models are easier to inspect.

What breaks if removed:

- Retrieval agent cannot obtain evidence.
- Memory query endpoint also loses evidence retrieval.

### `backend/app/services/store.py:154` - `_keyword_search(query, account_id, top_k)`

Why it exists:

- Provides retrieval when Supabase/vector search is unavailable.

Why this module:

- It searches the store's in-memory chunks.

Pattern:

- Fallback strategy.

Data transformation:

- Tokenizes query into lowercase alphanumeric terms.
- Iterates in-memory chunks for matching account or global docs.
- Scores chunks by term overlap divided by square root of chunk vocabulary size.
- Adds a small domain keyword fallback for credential/renewal/SLA terms.
- Sorts by score.
- Converts top chunks into `Evidence`.

Alternative:

- Return a fixed set of evidence.
- They likely avoided that because keyword scoring makes fallback somewhat responsive to the user interaction.

What breaks if removed:

- Demo fallback mode cannot retrieve context.

## 8. Analysis Node

### `backend/app/agents/workflow.py:151` - `_analysis_node(state)`

Why it exists:

- Turns interaction plus retrieved evidence into business analysis.

Why this module:

- It is an agent responsibility: understand risk, opportunity, missing information, and decision points.

Pattern:

- Business analyst agent node.

Data transformation:

- Converts `Evidence` models into plain dicts with `model_dump()`.
- Builds fallback analysis dict.
- Calls `llm.complete_json(...)`.
- Ensures result is a dict.
- Adds `analysis` to workflow state.
- Appends trace.

Alternative:

- Hardcode all analysis.
- Use only rule-based analysis.
- They likely used an LLM because the challenge rewards reasoning over unstructured interactions.

What breaks if removed:

- Recommendation generation loses structured business context.
- UI risk/confidence analysis becomes mostly fallback/default.

### `backend/app/services/groq_client.py:65` - `GroqRouter.complete_json(system, user, fallback, model, temperature)`

Why it exists:

- Gives callers structured JSON from an LLM with a fallback.

Why this module:

- JSON parsing and provider fallback are cross-cutting LLM concerns.

Pattern:

- LLM gateway / parser wrapper.

Data transformation:

- Calls `complete(...)`.
- If no LLM result, returns fallback.
- Parses model text with `_parse_json()`.
- Returns parsed dict/list or fallback.

Alternative:

- Let each agent parse JSON independently.
- They likely centralized it to avoid repeated fragile parsing code.

What breaks if removed:

- Analysis and recommendation nodes lose their structured-output helper.

### `backend/app/services/groq_client.py:27` - `GroqRouter.complete(...)`

Why it exists:

- Handles raw Groq chat completion calls.

Why this module:

- Provider SDK code belongs in the provider adapter.

Pattern:

- Adapter / gateway / retry-across-keys.

Data transformation:

- Input:
  - system prompt string.
  - user prompt string.
  - model name.
  - temperature.
  - max tokens.
- Builds Groq chat messages.
- Calls Groq SDK.
- Extracts assistant message content.
- Wraps result in `LLMResult`.

Alternative:

- Use one API key only.
- Use LangChain's Groq integration.
- They likely used direct SDK for simple key rotation and fewer abstractions.

What breaks if removed:

- No live Groq inference.

### `backend/app/services/groq_client.py:24` - `GroqRouter.enabled`

Why it exists:

- Quickly checks whether any Groq keys are configured.

Why this module:

- LLM availability is owned by the Groq adapter.

Pattern:

- Availability property.

Data transformation:

- Converts `settings.groq_api_keys` list into boolean.

Alternative:

- Check settings directly at every call site.
- They likely avoided that to keep provider checks centralized.

What breaks if removed:

- `complete()` and other callers need a different way to know whether live LLM is available.

### `backend/app/services/groq_client.py:80` - `_parse_json(content)`

Why it exists:

- Recovers JSON from model output even if wrapped in Markdown fences or surrounded by extra text.

Why this module:

- This is LLM-output sanitation for the Groq adapter.

Pattern:

- Parser helper / defensive parsing.

Data transformation:

- Tries direct `json.loads`.
- Tries fenced code block extraction.
- Tries substring from first `{` or `[` to last `}` or `]`.
- Returns parsed dict/list or `None`.

Alternative:

- Require perfect JSON only.
- They likely avoided that because LLMs sometimes wrap JSON despite instructions.

What breaks if removed:

- More LLM responses fall back unnecessarily, or invalid text could crash callers.

## 9. Recommendation Node

### `backend/app/agents/workflow.py:187` - `_recommendation_node(state)`

Why it exists:

- Converts analysis and evidence into ranked next best actions.

Why this module:

- Recommendation generation is a distinct agent responsibility.

Pattern:

- Recommendation agent node / mapper from LLM JSON to domain models.

Data transformation:

- Reads `analysis` and `retrieved_context`.
- Converts evidence to dicts.
- Calls `llm.complete_json(...)` with a fallback recommendation set.
- Iterates up to five raw items.
- Normalizes priority.
- Parses and clamps confidence.
- Converts evidence indexes into `Evidence` objects using `_select_evidence()`.
- Builds typed `Recommendation` models.
- Adds recommendations to state.
- Appends trace with recommendation titles.

Alternative:

- Return raw LLM JSON directly to frontend.
- They likely avoided that because the UI needs predictable fields and validation.

What breaks if removed:

- No recommendations are generated for the UI.

### `backend/app/agents/workflow.py:287` - `_select_evidence(evidence, indexes)`

Why it exists:

- Maps LLM-provided evidence indexes to actual evidence objects.

Why this module:

- Evidence selection is part of recommendation assembly.

Pattern:

- Mapping/validation helper.

Data transformation:

- Converts raw indexes to integers.
- Ignores invalid indexes.
- Selects matching evidence items.
- Falls back to first three evidence items if none selected.

Alternative:

- Ask the LLM to copy full evidence objects.
- They likely avoided that because copying source objects increases prompt size and risk of hallucinated evidence fields.

What breaks if removed:

- Recommendations cannot attach supporting evidence reliably.

## 10. Memory Node

### `backend/app/agents/workflow.py:270` - `_memory_node(state)`

Why it exists:

- Prepares memory updates after recommendation generation.

Why this module:

- Memory preparation is a separate agent responsibility in the platform story.

Pattern:

- Memory agent node.

Data transformation:

- Creates `memory_updates` list with episodic/profile summaries.
- Adds it to state.
- Appends trace.

Alternative:

- Persist memory immediately here.
- They likely avoided that because human review should determine accepted/rejected memory, and this node currently prepares rather than commits.

What breaks if removed:

- `AgentRunResult.memory_updates` is empty.
- Agent trace loses the memory step required by the challenge narrative.

## 11. Workflow Result And Persistence

### `backend/app/agents/workflow.py:38` - back inside `Flow360Workflow.run()`

After graph execution, `run()` builds:

```py
AgentRunResult(
  run_id=...,
  account_id=...,
  account_name=...,
  analysis=...,
  recommendations=...,
  agent_trace=...,
  retrieved_context=...,
  memory_updates=...,
  mode="live" if self.llm.enabled and self.store.live_mode else "demo-fallback",
)
```

Why it exists:

- Creates the stable API response shape expected by frontend.

Pattern:

- DTO assembly. DTO means data transfer object.

Data transformation:

- Internal mutable `FlowState` becomes validated `AgentRunResult`.
- Mode combines LLM availability and Supabase availability.

Alternative:

- Return raw workflow state.
- They likely avoided that because raw state is less stable and may contain internal-only fields.

What breaks if removed:

- FastAPI response shape no longer matches frontend `AgentRunResult`.

### `backend/app/services/store.py:178` - `PlatformStore.save_run(run_id, result)`

Why it exists:

- Persists a record of the planner run.

Why this module:

- Runs are storage concerns.

Pattern:

- Repository persistence method.

Data transformation:

- Stores run data in `_runs`.
- If Supabase is live, upserts into `agent_runs` table.

Alternative:

- Do not persist runs.
- They likely persisted because trace/history is part of memory and explainability.

What breaks if removed:

- `GET /agent/runs/{run_id}` cannot retrieve newly created runs.
- Audit/history story weakens.

### `backend/app/services/store.py:206` - `PlatformStore.save_recommendations(recommendations)`

Why it exists:

- Persists generated recommendations.

Why this module:

- Recommendation persistence belongs in the store.

Pattern:

- Repository persistence method.

Data transformation:

- Converts each Pydantic `Recommendation` to JSON-safe dict.
- Stores in `_recommendations`.
- If Supabase is live, upserts rows into `recommendations`.

Alternative:

- Only return recommendations without saving.
- They likely saved them because the dashboard has a recommendation inbox and review endpoint.

What breaks if removed:

- Recommendation review may not find recommendations in memory.
- Dashboard refresh cannot list previously generated recommendations.

## 12. Backend Response To Frontend

### FastAPI serialization of `AgentRunResult`

Why it exists:

- Converts Python/Pydantic objects into JSON over HTTP.

Why this module:

- FastAPI handles it automatically at the route boundary.

Pattern:

- Framework serialization.

Data transformation:

- Pydantic models and datetimes become JSON-compatible objects/strings.

Alternative:

- Manually call `.model_dump(mode="json")`.
- They likely relied on FastAPI to reduce boilerplate.

What breaks if removed:

- Browser cannot receive a JSON planner result.

## 13. Frontend Receives Result And Updates State

### `frontend/src/lib/api.ts:39` - return from `runPlanner()`

Why it exists:

- Gives `handleRunPlanner()` either real backend result or fallback result.

Data transformation:

- Raw JSON becomes TypeScript-typed `AgentRunResult` by assertion.
- Note: this is compile-time typing, not runtime validation.

Alternative:

- Validate response with Zod.
- They likely skipped runtime validation for speed.

What breaks if removed:

- UI cannot obtain planner result.

### `frontend/src/components/flow-dashboard.tsx:124` - `handleRunPlanner()` state updates

Why it exists:

- Makes the result visible to React rendering.

Data transformation:

- `result.recommendations` becomes `run.recommendations`.
- First recommendation becomes `selected`.
- `activeView` becomes `"command"`.
- `isRunning` becomes `false`.

Alternative:

- Store recommendations separately instead of storing whole `run`.
- They likely kept the whole run because trace, analysis, context, and mode are also used.

What breaks if removed:

- The backend may respond, but the UI would not display new recommendations.

## 14. React Recomputes Display Data

### `frontend/src/components/flow-dashboard.tsx:89` - `rawRecommendations`

Why it exists:

- Chooses current run recommendations when available, otherwise initial dashboard recommendations.

Pattern:

- Derived state.

Data transformation:

- `run?.recommendations.length ? run.recommendations : state.recommendations`

Alternative:

- Copy recommendations into a separate state variable.
- They likely avoided that to prevent duplicate state.

What breaks if removed:

- The dashboard would not know whether to display new run results or old state.

### `frontend/src/components/flow-dashboard.tsx:90` - `recommendations = useMemo(...)`

Why it exists:

- Deduplicates and limits recommendations.

Pattern:

- Memoized selector.

Data transformation:

- Builds a `Set` of title/action keys.
- Removes duplicates.
- Limits to eight items.

Alternative:

- Deduplicate on backend.
- They likely did frontend dedupe because fallback/live data can overlap during demos.

What breaks if removed:

- Duplicate recommendations may appear, especially when fallback and backend data overlap.

### `frontend/src/components/flow-dashboard.tsx:101` - `trace`

Why it exists:

- Supplies agent trace UI from latest run.

Data transformation:

- Uses `run?.agent_trace ?? []`.

What breaks if removed:

- Trace view cannot show actual planner steps.

### `frontend/src/components/flow-dashboard.tsx:102` - `analysis`

Why it exists:

- Supplies risk/health display.

Data transformation:

- Uses `run?.analysis ?? {}`.

What breaks if removed:

- Intake view cannot show updated urgency/health.

### `frontend/src/components/flow-dashboard.tsx:104` - `sourceCount = useMemo(...)`

Why it exists:

- Counts unique evidence sources for UI summary.

Pattern:

- Memoized selector.

Data transformation:

- Flattens all recommendation evidence.
- Extracts `source_id`.
- Counts unique ids.

What breaks if removed:

- UI loses source count in recommendation/trace panels.

### `frontend/src/components/flow-dashboard.tsx:109` - `visibleRecommendations`

Why it exists:

- Shows fewer recommendations on command view, all elsewhere.

Data transformation:

- `activeView === "command" ? recommendations.slice(0, 5) : recommendations`

What breaks if removed:

- Command view may become crowded or inconsistent.

### `frontend/src/components/flow-dashboard.tsx:110` - `selectedConfidence`

Why it exists:

- Provides a safe display confidence.

Data transformation:

- Uses selected confidence if positive, otherwise defaults to 82.

What breaks if removed:

- Bad/zero confidence could display awkwardly.

## 15. UI Displays Recommendations

### `frontend/src/components/flow-dashboard.tsx:308` - `commandView()`

Why it exists:

- Builds the main dashboard view shown after planner run.

Why this module:

- It is screen-specific rendering inside `FlowDashboard`.

Pattern:

- View composition function.

Data transformation:

- Maps state metrics into cards.
- Calls `recommendationInbox("Top Actions")`.
- Calls `selectedAction()`.
- Calls `agentDecisionFlow()`.

Alternative:

- Split into separate React components.
- They likely kept helper functions in one file for demo velocity.

What breaks if removed:

- The command tab has no content.

### `frontend/src/components/flow-dashboard.tsx:178` - `recommendationInbox(title)`

Why it exists:

- Renders the ranked recommendation list.

Pattern:

- Presentational helper.

Data transformation:

- Maps `visibleRecommendations` into clickable buttons.
- Displays title, priority, action, owner, due date.
- On click, updates `selected`.

Alternative:

- Make `RecommendationInbox` a standalone component.
- They likely did not because state dependencies are local and numerous.

What breaks if removed:

- Recommendations may exist in state but will not be visible as a list.

### `frontend/src/components/flow-dashboard.tsx:233` - `selectedAction()`

Why it exists:

- Displays detailed information for the currently selected recommendation.

Pattern:

- Detail panel / master-detail UI.

Data transformation:

- Reads `selected`.
- Displays confidence, rationale, owner, due date, business metric.
- Wires approve/reject buttons to `handleReview()`.

Alternative:

- Use a modal or drawer.
- They likely used an inline panel because it is better for a dense operator dashboard.

What breaks if removed:

- Users can see the list but not understand or review a selected action.

### `frontend/src/components/flow-dashboard.tsx:281` - `agentDecisionFlow()`

Why it exists:

- Shows a visual explanation of how interactions, knowledge, and memory lead to risk/reason/action.

Pattern:

- Explainability panel.

Data transformation:

- Maps static `decisionSignals` into UI cards.

Alternative:

- Generate this panel dynamically from trace.
- They likely kept it static for a reliable demo visual.

What breaks if removed:

- The UI loses a clear explanation of agentic decision flow.

## Compact End-To-End Call Graph

```text
User click
  -> frontend/src/components/flow-dashboard.tsx
     FlowDashboard button onClick
  -> handleRunPlanner()
  -> frontend/src/lib/api.ts
     runPlanner(interaction)
  -> request<AgentRunResult>("/agent/run")
  -> backend/app/main.py
     run_agent(payload: AgentRunRequest)
  -> backend/app/agents/workflow.py
     Flow360Workflow.run(request)
  -> _planner_node()
     -> _append_trace()
  -> _ingestion_node()
     -> PlatformStore.ingest_text()
        -> chunk_text()
        -> EmbeddingService.embed()
           -> _fit_dimension() or _deterministic_embedding()
  -> _retrieval_node()
     -> EnterpriseRetriever.search()
        -> PlatformStore.retrieve_context()
           -> EmbeddingService.embed()
           -> Supabase match_document_chunks OR _keyword_search()
  -> _analysis_node()
     -> GroqRouter.complete_json()
        -> complete()
           -> enabled
        -> _parse_json()
  -> _recommendation_node()
     -> GroqRouter.complete_json()
        -> complete()
        -> _parse_json()
     -> _select_evidence()
  -> _memory_node()
     -> _append_trace()
  -> PlatformStore.save_run()
  -> PlatformStore.save_recommendations()
  -> FastAPI JSON response
  -> frontend runPlanner() returns result
  -> handleRunPlanner() setRun/setSelected/setActiveView/setIsRunning
  -> React recomputes recommendations/useMemo values
  -> commandView()
     -> recommendationInbox()
     -> selectedAction()
     -> agentDecisionFlow()
```

## Senior-Engineer Takeaways

1. The app is intentionally layered:
   - UI event handler.
   - Frontend API client.
   - HTTP controller.
   - Workflow orchestrator.
   - Service adapters.
   - Store/repository.
   - UI rendering helpers.

2. The strongest design choice is fallback resilience:
   - Frontend has fallback data.
   - Backend store has memory fallback.
   - Embeddings have deterministic fallback.
   - LLM calls have JSON fallback.

3. The weakest production area is silent failure:
   - Many backend `except Exception: pass` blocks preserve the demo but hide operational problems.

4. The planner is more architectural than dynamic:
   - LangGraph is used, but the graph is linear.
   - A production version would introduce conditional routing, tool selection, and policy checks.

5. The data contract is mostly duplicated, not generated:
   - Backend Pydantic models and frontend TypeScript types mirror each other manually.
   - A production system might generate TypeScript clients from OpenAPI.
