# Alberta Direct: Workplace Injury Support

**Tell your story once.** An agentic Government of Alberta service prototype that coordinates workplace injury reporting, 90% net income replacement, Edmonton clinic booking, and optional federal benefit coordination from a single verified intake.

![Alberta Direct Calgary Christmas Architecture Sketch](docs/assets/alberta-direct-calgary-christmas-sketch.png)

<p align="center">
  <a href="#at-a-glance">At a Glance</a> •
  <a href="#see-it-in-action">Walkthrough &amp; Screens</a> •
  <a href="#quick-start">Quick Start</a> •
  <a href="#the-problem-and-solution">Purpose</a> •
  <a href="#capabilities-and-guardrails">Capabilities</a> •
  <a href="#architecture-local-vs-google-cloud">Architecture</a> •
  <a href="#judge-qa-managing-government-site-context">Context Q&amp;A</a> •
  <a href="#how-it-was-built-live-multi-agent-sprint">How It Was Built</a> •
  <a href="#disclaimer">Disclaimer</a>
</p>

> [!CAUTION]
> **Competition Prototype (Inspiration Only - Do Not Run in Production As-Is):** Built live during **Vibe Games 2: The Agentic Government Challenge** using fictional personas and public rules strictly for demonstration and inspiration. This is **not** an official Government of Alberta service, must **not** be deployed to production as-is, and is provided **"AS IS"** with **zero warranty or responsibility of any kind**. See full [Disclaimer](#disclaimer).

---

## At a Glance

| Dimension | Summary |
| :--- | :--- |
| **What It Solves** | Eliminates the *"Tell It Three Times"* trap when injured at work (coordinating Worker Form C060, 72-hour Employer Form C040, 48-hour Physician Form C050, wage replacement, clinic booking, and federal backup support). |
| **Hero Journey** | **Dev Patel** (41, Edmonton ironworker, with spouse **Priya Patel** as an Authorized Family Delegate) goes from one Emergency Department trigger or voice/photo intake to all three statutory clocks turning green. |
| **4-Slice Stack** | **Citizen Portal** (`React 19`, `:3000`) + **Shared State & Mock Ministry Hub** (`FastAPI`, `:8000`) + **Stage-Gated Workflow Agent** (`Google ADK 2.x`, `:8082`) + **Gov 4.0 MCP App Plugin** (`SEP-1865 stdio + ui://`) for any MCP-capable **Personal Agent**. |
| **Try It in 30s** | Includes a self-contained **Demo Mode** that runs entirely in the browser with **no API keys or backend required**, alongside a **Live Mode** wired to FastAPI and Gemini / Vertex AI. |
| **Live Sprint Stats** | Planned and built end-to-end in **under 60 minutes** using **Antigravity Hub** with parallel agents and subagents (~13M total tokens on **Gemini Neon medium**: ~1M input, ~600K output, remainder cached; **$69.74** total cost). |

---

## See It in Action

Watch Dev Patel's complete flow: **Stage 1** policy research -> **Stage 2** 40/60 Split Plan Review -> **Citizen Approval Gate** -> **Wave 1 & Wave 2** topological execution -> in-person Edmonton clinic booking -> pre-populated Service Canada printable paper form -> **Active Cases**, **Conflicts**, and the **3-Tab Policy & Data Minimization Audit Drawer**.

![Alberta Direct Interactive Walkthrough](docs/assets/alberta-direct-walkthrough.gif)

<details>
<summary><strong>Browse All 6 High-Resolution Key Screens (Click to Expand)</strong></summary>

| Screen | Preview |
| :--- | :--- |
| **1. Home Workspace & Proactive Trigger**<br>Calm Government of Alberta intake with verified account pill, Age 18/41/60 tone presets, hands-free voice toggle, proactive Emergency Department alert, and grounded citations. | ![Home Workspace](docs/assets/screenshot-01-home.png) |
| **2. 40/60 Split Plan Review & Citizen Approval Gate**<br>Dynamically expands from chat into a side-by-side review showing masked "Tell It Once" personal details, payout metrics, and explicit approval before anything runs. | ![Split Plan Review and Citizen Approval Gate](docs/assets/screenshot-02-plan-review.png) |
| **3. Wave 1 & Wave 2 Execution with Unlocked Claim Number**<br>Once approved, Wave 1 emits the Workers' Compensation Board of Alberta claim number (`WCB-AB-2026-749201`), automatically hydrating Wave 2 wage replacement and clinic booking. | ![Executed Waves and Claim Number](docs/assets/screenshot-03-executed-workflow.png) |
| **4. Cross-Jurisdiction Printable Paper Form (Honest Boundary)**<br>For federal Service Canada sharing, residents can review editable pre-filled fields, print/download the form, or choose **I Will Mail This Myself** so zero data leaves electronically. | ![Pre-Populated Printable Paper Form](docs/assets/screenshot-04-paper-form.png) |
| **5. Active Cases Tracker**<br>Collapsible case tracker displaying wave progress, step dependencies, emitted claim references, and a one-click jump back to chat. | ![Active Cases View](docs/assets/screenshot-05-active-cases.png) |
| **6. My Data & Conflicts + 3-Tab Audit Drawer**<br>Resolves conflicting employer records alongside the collapsible audit drawer detailing shared vs. withheld fields, official receipt IDs, Real vs. Mocked ledger, and Path to Real blueprint. | ![Audit and Data Minimization Drawer](docs/assets/screenshot-06-audit-drawer.png) |

</details>

---

## Quick Start

### Option A: Instant Demo Mode (30 Seconds, No API Keys Required)

Explore the entire interactive Citizen Portal immediately using the built-in scenario state (`docs/STATE_CONTRACT.json`):

```bash
cd frontend
npm install
npm run dev
```

Open **`http://127.0.0.1:3000`** (defaults to **Demo** mode in the top bar). Press `Alt+R` anytime to reset the walkthrough.

### Option B: Full 4-Slice Live Stack (FastAPI + ADK 2.x + Gemini + MCP)

<details>
<summary><strong>Expand Full Local Setup &amp; Smoke Test Commands</strong></summary>

#### Prerequisites
- **Python**: 3.11 to 3.13 (plus [`uv`](https://docs.astral.sh/uv/) for `alberta-direct/`)
- **Node.js**: 20+ and `npm`
- **Gemini Credentials**: `GEMINI_API_KEY` from Google AI Studio, or Vertex AI (`GOOGLE_CLOUD_PROJECT` + `GOOGLE_GENAI_USE_VERTEXAI=TRUE`)

#### 1. Configure Environment
```bash
cp .env.example .env
cp .env.example alberta-direct/.env
```
Populate `GEMINI_API_KEY` (or `GOOGLE_CLOUD_PROJECT` + `GOOGLE_GENAI_USE_VERTEXAI=TRUE` + `GOOGLE_CLOUD_LOCATION=global`). Key defaults: `BACKEND_URL=http://127.0.0.1:8000`, `ADK_URL=http://127.0.0.1:8082`, `ADK_PORT=8082`.

#### 2. Start Slice 1: Shared FastAPI Hub (`:8000`)
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn server:app --host 127.0.0.1 --port 8000 --reload
```
- Health: `http://127.0.0.1:8000/api/health` | OpenAPI Docs: `http://127.0.0.1:8000/docs`

#### 3. Start Slice 2: Google ADK 2.x Agent (`:8082`)
```bash
cd alberta-direct
uv sync
uv run uvicorn app.fast_api_app:app --host 127.0.0.1 --port 8082
```
- Health: `http://127.0.0.1:8082/api/health`

#### 4. Start Slice 3: Citizen Web Portal (`:3000`)
```bash
cd frontend
npm install
npm run dev
```
Open `http://127.0.0.1:3000` and switch the header toggle from **Demo** to **Live**.

#### 5. Build & Register Slice 4: MCP App Plugin (`alberta-gov-plugin/`)
```bash
cd alberta-gov-plugin/ui
npm install
npm run build
```
Ensure `mcp` and `httpx` are installed in the Python environment used by `alberta-gov-plugin/run_mcp.sh`, then connect `alberta-gov-plugin/` to any MCP-capable **Personal Agent** or host (such as Antigravity).

#### Run Backend Smoke Tests
```bash
cd backend
python test_smoke.py
```

</details>

---

## The Problem and Solution

### Today: "The Tell It Three Times Trap"
When an Alberta worker is injured on a job site, income and care depend on three separate reports matching under strict statutory clocks:
1. **Worker Report of Injury (Form C060)** submitted to the Workers' Compensation Board of Alberta.
2. **Employer Report of Injury (Form C040)** due within **72 hours** (penalties up to $25,000 for late filing).
3. **Physician First Report (Form C050)** due within **48 hours** under Section 34 of the Workers' Compensation Act.

Until all three align, **90% net wage replacement** (up to the $110,900 annual maximum, targeting first payment within 14 days) can stall while bills arrive. Workers must separately navigate **27 weeks of job-protected Long-Term Illness and Injury Leave** under Alberta Employment Standards, **Occupational Injury Service clinic** booking, and backup federal **Employment Insurance Sickness Benefits** with Service Canada.

### With Alberta Direct: "Tell It Once"
Whether started proactively from a hospital Emergency Department visit notification or from a 45-second voice note with photos of a discharge slip and paystub, **Dev Patel** tells his story once. Alberta Direct researches the applicable rules with official links, builds a dependency-aware 2-wave plan, waits for explicit citizen approval over masked personal details, executes approved filings in order, books an Edmonton clinic slot with a **QR Reception Pass** for direct billing, and offers a pre-populated printable paper form where data crosses to the federal government.

---

## Capabilities and Guardrails

| Pillar | Key Capabilities Built |
| :--- | :--- |
| **3-Stage Citizen Flow** | **Stage 1 (`research`)** answers in plain language with citations and zero execution -> **Stage 2 (`plan_review`)** expands into a 40/60 Split View with live Mermaid DAG -> **Stage 3 (`execution`)** runs approved waves and emits receipts. |
| **Accessibility & Empathy** | **Age/Tone Presets** (Age 18 First-Time Worker, Age 41 Standard, Age 60 Unhurried), **Hands-Free Voice Mode** (Web Speech dictation + full-page readback for hand injuries), **EN \| FR** toggle, Light/Dark theme, **zero bare acronyms**, and **Family Delegate** access with instant revoke. |
| **Two-Tier Consent & Safety** | UI Citizen Approval Gate with masked personal details **plus** ADK `before_tool_callback` confirmation **plus** server-side HTTP 403 `_verify_consent_grant` guard on every transactional ministry endpoint. |
| **Honest Boundaries** | `manual_in_person` steps pause automation to book an Edmonton clinic exam; `shares_data_externally` federal steps offer an editable **Printable Paper Form** (`I Will Mail This Myself`); **My Data & Conflicts** resolves mismatched employer records. |
| **Gov 4.0 Personal Agent MCP** | Deliverable SEP-1865 MCP App (`alberta-gov-plugin/`) lets any MCP-capable **Personal Agent** discover workflows, render the interactive `ui://alberta-workflow/flow` widget, and submit approvals via `app.callServerTool()`. |
| **Explicit Demo vs. Live** | **Demo Mode** runs offline from `STATE_CONTRACT.json`; **Live Mode** connects to `:8000` and `:8082` with live health badges and explicit error banners (never silently faking agent output). |

<details>
<summary><strong>Deep Dive: Per-Slice Endpoints, ADK 2.x Graph &amp; Real vs. Mocked Ledger</strong></summary>

### Slice-by-Slice Technical Breakdown

- **Slice 1 - Shared State & Ministry Hub (`backend/`, `:8000`)**:
  - Core routes: `GET /api/health`, `GET|POST /workflow-state`, `POST /workflow/run`, `POST /workflow/upload` (Gemini multimodal extraction), `POST /webhook/proactive-trigger`, `POST /consent/approve` (idempotent topological wave engine), `POST /appointments/book`, `POST /paper-form/select`, `POST /conflicts/resolve`, `POST /delegate/revoke`, `POST /profile/communication`, `POST /services/toggle`, `POST /reset`.
  - 5 Consent-Guarded Mock Ministry Routes (HTTP 403 without valid `consent_grant_id`):
    1. `POST /ministries/wcb/worker-report` -> emits `wcb_claim_number` (Form C060)
    2. `POST /ministries/wcb/employer-notice` -> emits `employer_notice_id` (72h Form C040 prompt)
    3. `POST /ministries/wcb/income-replacement` -> consumes `wcb_claim_number`, emits `payout_schedule_id`
    4. `POST /ministries/health/ois-appointment` -> consumes `wcb_claim_number`, emits `ois_appointment_id` + QR Pass
    5. `POST /ministries/federal/ei-sickness-bridge` -> consumes `wcb_claim_number`, emits `ei_bridge_ref`
- **Slice 2 - Google ADK 2.x Workflow (`alberta-direct/`, `:8082`)**:
  - Graph: `START -> workflow_planner -> stage_gate_router -> (END on research/plan_review/chat | ministry_executor on execution)`.
  - `alberta_policy_researcher`: `AgentTool`-isolated `google_search` sub-agent using a 4-tier domain guide (`alberta.ca`, `wcb.ab.ca`/`afsc.ca`/`albertahealthservices.ca`, `canada.ca`, `edmonton.ca`/`calgary.ca`/`reddeer.ca`) and a 1-call `before_model_callback` loop guard.
  - `ministry_executor`: Discovers ministry tools dynamically from `http://127.0.0.1:8000/openapi.json` via `LazyOpenAPIToolset`, gated by `hitl_before_tool_callback` and `audit_after_tool_callback`, plus A2A routes at `/a2a/app`.
- **Slice 4 - MCP App Plugin (`alberta-gov-plugin/`, `stdio`)**:
  - Exposes `run_citizen_workflow`, `approve_pending_action`, and `show_workflow_status` + single-file `ui://alberta-workflow/flow` (`text/html;profile=mcp-app`).

### Real vs. Mocked Transparency Ledger

| Layer | Status in Prototype | Details |
| :--- | :--- | :--- |
| **Gemini Reasoning & Thinking Traces** | **Real** (Live Mode) | Live Gemini inference via `BuiltInPlanner` and typed `WorkflowPlan` schemas |
| **Policy & Rules Grounding** | **Real** (Live Mode) | Live `google_search` grounding across `wcb.ab.ca`, `alberta.ca`, and `canada.ca` |
| **ADK 2.x Graph, Toolset & Callbacks** | **Real** | Stage-gated routing, `LazyOpenAPIToolset`, HITL confirmation, and receipt syncing |
| **FastAPI Wave Engine & 403 Consent Guard** | **Real** | Server-side consent verification, topological wave execution, and OpenAPI specs |
| **SEP-1865 MCP App Plugin** | **Real** | Working `stdio` MCP server and single-file interactive `ui://` bundle |
| **Ministry Endpoints (5) & ED Webhook** | **Mocked** | Simulated WCB-Alberta, Edmonton clinic slot booking, Service Canada bridge, and ED trigger |

</details>

---

## Architecture: Local vs. Google Cloud

### 1. Local Development Architecture

Locally, the four slices run as independent processes over `127.0.0.1` and `stdio`. Vite proxies `/api`, `/workflow*`, `/consent`, and `/ministries` calls from `:3000` to `:8000`, while any MCP-capable **Personal Agent** (demoed with Antigravity) connects over `stdio` MCP to interact with the Gov 4.0 service.

```mermaid
flowchart LR
    subgraph Users["Local Users & Clients"]
        Browser["Citizen Browser\nhttp://127.0.0.1:3000"]
        PersonalAgent["Personal Agent\n(Any MCP-Capable Harness,\ne.g. Antigravity)"]
    end

    subgraph Slice3["Slice 3: Citizen Portal (frontend/)"]
        Vite["React 19 + Vite Dev/Preview\nPort 3000\nDemo Mode | Live Mode\nVite API Proxy -> :8000"]
    end

    subgraph Slice4["Slice 4: MCP App Plugin (alberta-gov-plugin/)"]
        MCP["mcp_server.py (stdio)\nTools: run_citizen_workflow,\napprove_pending_action,\nshow_workflow_status"]
        MCPUI["ui://alberta-workflow/flow\nSingle-File Bundle\napp.callServerTool()"]
    end

    subgraph Slice1["Slice 1: Shared State & Ministry Hub (backend/)"]
        API["FastAPI Hub\nPort 8000\n/workflow/run, /consent/approve,\n/appointments/book, /paper-form/select"]
        State["In-Memory CITIZEN_STATE\nConsent Grants (HTTP 403 Guard)\nIdempotency Store & Wave Executor"]
        Ministries["5 Mock Ministry OpenAPI Routes\n/openapi.json\nWCB C060/C040/Wage | OIS Clinic | EI Bridge"]
    end

    subgraph Slice2["Slice 2: ADK 2.x Workflow Service (alberta-direct/)"]
        ADKApp["ADK FastAPI + A2A Server\nPort 8082 (/api/health, /a2a/app)"]
        Planner["workflow_planner (LlmAgent)\nBuiltInPlanner + WorkflowPlan DAG"]
        Researcher["alberta_policy_researcher\nAgentTool + google_search"]
        Router["stage_gate_router (@node)\nBlocks execution until approved"]
        Executor["ministry_executor (LlmAgent)\nLazyOpenAPIToolset\nHITL & Audit Callbacks"]
    end

    subgraph CloudAI["External AI Services"]
        Gemini["Gemini API or Vertex AI\nMODEL_ID / FAST_MODEL_ID"]
        GSearch["Google Search Grounding\nalberta.ca | wcb.ab.ca | canada.ca"]
    end

    Browser --> Vite
    Vite -->|"Proxied HTTP REST"| API
    PersonalAgent <-->|"stdio MCP + ui://"| MCP
    MCP --- MCPUI
    MCP -->|"HTTP GET/POST :8000"| API

    API --- State
    API --- Ministries
    API -->|"POST Live Workflow Turns"| ADKApp

    ADKApp --> Planner
    Planner -->|"AgentTool"| Researcher
    Planner --> Router
    Router -->|"execution only"| Executor
    Executor -->|"Fetch /openapi.json & Invoke"| Ministries
    Executor -->|"POST /workflow-state Receipts"| API

    Planner --> Gemini
    Executor --> Gemini
    Researcher --> Gemini
    Researcher --> GSearch
```

### 2. Google Cloud Production Architecture

Deploying to Google Cloud builds directly on the included `alberta-direct/Dockerfile` and Terraform stack (`alberta-direct/deployment/terraform/single-project/`), upgrading in-memory state and mock routes to Cloud Run v2 with Agent Identity, Cloud SQL, Vertex AI, Apigee, and BigQuery GenAI telemetry.

```mermaid
flowchart TB
    subgraph Citizens["Citizens & Connected Assistants"]
        WebUser["Alberta Resident Browser\nDesktop & Mobile"]
        Delegate["Authorized Family Delegate"]
        MCPClient["Personal Agent\n(Any MCP-Capable AI Harness)"]
    end

    subgraph Edge["Google Cloud Edge & Security"]
        GLB["Cloud Load Balancing\nHTTPS + Cloud Armor WAF"]
        Auth["MyAlberta Digital ID / OIDC\nIdentity Platform & IAM"]
        CDN["Cloud CDN + Cloud Storage\nStatic React 19 Portal Bundle"]
    end

    subgraph Compute["Cloud Run v2 (Serverless Containers, Regional VPC)"]
        BackendCR["Cloud Run: Citizen Hub API\nFastAPI State Orchestrator\nConsent Guard & Wave Executor\nInternal + Authenticated Ingress"]
        AgentCR["Cloud Run v2: alberta-direct\nFUNCTIONAL_TYPE_AGENT\nIDENTITY_TYPE_AGENT_IDENTITY\nADK 2.x Workflow + A2A\nSession Affinity, 1-10 Instances"]
        MCPCR["Cloud Run: MCP Gateway\nStreamable HTTP MCP App\n& ui://alberta-workflow/flow"]
    end

    subgraph AI["Vertex AI & Grounding"]
        Vertex["Vertex AI (locations/global)\nGemini 4 Models\nGOOGLE_GENAI_USE_ENTERPRISE"]
        Search["Vertex AI Search / Grounding"]
    end

    subgraph Data["Managed State, Storage & Secrets"]
        CloudSQL["Cloud SQL for PostgreSQL\nDurable Citizen State, Consent Ledger\n& ADK SESSION_SERVICE_URI"]
        GCS["Cloud Storage Bucket\nGcsArtifactService Uploads\n& OTel GenAI Completions JSONL"]
        Secrets["Secret Manager\nMinistry API Credentials\n& Signing Keys"]
    end

    subgraph Telemetry["Observability & Analytics (Terraform Provisioned)"]
        OTel["OpenTelemetry Collector\nCloud Trace & Cloud Logging"]
        LogSink["Cloud Logging Project Sink\ngen_ai.client.inference.operation.details"]
        BQ["BigQuery: alberta_direct_telemetry\nLog Export Table + GCS External Table\n+ completions_view"]
    end

    subgraph ExternalGov["Real Ministry & Federal Integrations (Path to Production)"]
        Apigee["Apigee API Management\nVPC Service Controls / Cloud NAT"]
        WCB["Workers' Compensation Board of Alberta\nForms C060 / C040 / Wage APIs"]
        AHS["Alberta Health / OIS Clinics\nEmergency Dept Webhooks & Booking"]
        Fed["Service Canada\nEI Sickness Bridge / Printable Mail"]
    end

    WebUser --> GLB
    Delegate --> GLB
    MCPClient --> GLB

    GLB --> Auth
    GLB --> CDN
    GLB --> BackendCR
    GLB --> MCPCR

    MCPCR -->|"IAM-Authenticated HTTPS"| BackendCR
    BackendCR -->|"IAM-Authenticated HTTPS"| AgentCR
    AgentCR -->|"OpenAPI Tool Calls & Receipts"| BackendCR

    AgentCR -->|"Agent Identity Auth"| Vertex
    AgentCR --> Search

    BackendCR --> CloudSQL
    AgentCR --> CloudSQL
    BackendCR --> GCS
    AgentCR --> GCS
    BackendCR --> Secrets
    AgentCR --> Secrets

    AgentCR -->|"OTEL_TO_CLOUD"| OTel
    BackendCR --> OTel
    OTel --> LogSink
    LogSink --> BQ
    GCS -->|"External Table"| BQ

    BackendCR --> Apigee
    Apigee --> WCB
    Apigee --> AHS
    Apigee --> Fed
    AHS -->|"Proactive ED Event Webhook"| Apigee
```

<details>
<summary><strong>Local vs. Google Cloud Mapping &amp; Terraform Deployment Notes</strong></summary>

| Concern | Local Development | Google Cloud Deployment |
| :--- | :--- | :--- |
| **Citizen Portal (`:3000`)** | Vite dev/preview server | Cloud Storage + Cloud CDN (or Cloud Run) behind Cloud Load Balancing & Cloud Armor |
| **Shared State Hub (`:8000`)** | FastAPI with in-memory `CITIZEN_STATE` | Cloud Run v2 backed by Cloud SQL for PostgreSQL for durable cases, consent ledger, and idempotency |
| **ADK 2.x Agent (`:8082`)** | `uvicorn` with `InMemorySessionService` | Cloud Run v2 (`FUNCTIONAL_TYPE_AGENT` + `IDENTITY_TYPE_AGENT_IDENTITY`, session affinity, `1..10` instances) + Cloud SQL `SESSION_SERVICE_URI` |
| **Uploads & Artifacts** | Local demo files / in-memory | Cloud Storage via ADK `GcsArtifactService` (`LOGS_BUCKET_NAME`) |
| **Model Inference** | Gemini API key or local ADC | Vertex AI (`locations/global`) authenticated via Agent Identity |
| **Observability** | Console logs & UI Audit Drawer | OpenTelemetry (`OTEL_TO_CLOUD`, `NO_CONTENT` PII safety) -> Cloud Logging Sink -> BigQuery `completions_view` |
| **Ministry APIs** | 5 mocked FastAPI routes on `:8000/ministries/*` | Apigee API Management + VPC Service Controls bridging real provincial and federal endpoints |
| **MCP App (`stdio`)** | Local `run_mcp.sh` | Streamable HTTP MCP Gateway on Cloud Run (or local `stdio` bridge to authenticated Cloud Run Hub) |

#### Provisioning with the Included Terraform (`alberta-direct/deployment/terraform/single-project/`)
1. Enables `aiplatform`, `run`, `cloudbuild`, `bigquery`, `logging`, `cloudtrace`, `telemetry`, and `iam` APIs (`apis.tf`).
2. Provisions the Cloud Run v2 Agent service with `FUNCTIONAL_TYPE_AGENT` and `IDENTITY_TYPE_AGENT_IDENTITY` (`service.tf`), the GCS artifact/logs bucket (`storage.tf`), and the Cloud Logging -> BigQuery `alberta_direct_telemetry.completions_view` pipeline (`telemetry.tf`).
3. Build and deploy `alberta-direct/Dockerfile` to Cloud Run, deploy `backend/` and `frontend/` with `ADK_URL` and `SESSION_SERVICE_URI` configured via Secret Manager, and swap mocked `/ministries/*` handlers for Apigee-managed integrations.

</details>

---

## Judge Q&A: Managing Government Site Context

During the live **Vibe Games 2** demos, one of the judges asked: **how do you manage context across thousands of `alberta.ca` pages, federal `canada.ca` services, and search-limited government sites?**

- **In the 65-Minute Demo:** Context stays small and isolated via (1) structured ADK session state (`citizen_profile`, `emitted_artifacts`, `workflow_plan`) instead of raw chat history, (2) one-shot multimodal extraction on uploaded PDFs/images, (3) an `AgentTool`-isolated `alberta_policy_researcher` using a 4-tier domain guide (1 to 2 domains per query) with a 1-call `before_model_callback` loop guard, and (4) `LazyOpenAPIToolset` loading ministry schemas only on execution turns.
- **In Production on Google Cloud:** Replaces ad-hoc `site:` web search (which hits query caps, `robots.txt`/WAF blocks, deep PDF tables, and legal versioning gaps) with a **4-Tier Authoritative Knowledge Stack**:
  1. **First-Party Push Ingestion (`alberta.ca`, Crown agencies):** CMS/CKAN webhooks -> Eventarc -> Document AI -> Vertex AI Search with `effective_date` and `version_hash` (never scraping your own sites).
  2. **Curated External Corpus (`canada.ca`, municipalities):** Scheduled Open Data/sitemap syncs honoring `robots.txt`/`ETag` + allowlisted Vertex AI Search Website Data Stores.
  3. **Deterministic Policy-as-Data Store:** Ministry-signed structured rules (statutory clocks, dollar caps, uncrawlable portal rules) in Cloud SQL/Firestore so legal thresholds are never hallucinated.
  4. **Controlled Live Search Fallback:** Reserved strictly for breaking emergencies, paired with Hybrid Vector + BM25 reranking, Vertex AI Context Caching, Cloud DLP `vault://` PII tokenization, and Apigee semantic tool routing across 70+ services.

Read the full deep dive and production knowledge diagram in **[docs/CONTEXT_MANAGEMENT.md](docs/CONTEXT_MANAGEMENT.md)**.

---

## How It Was Built (Live Multi-Agent Sprint)

This entire 4-slice application (including research, architecture contracts, and UI/API wiring) was built in **under 60 minutes** using **Antigravity Hub** orchestrating parallel agents and subagents (~13M total tokens on **Gemini Neon medium**: ~1M input, ~600K output, remainder cached, for **$69.74**).

To make the live stage build engaging and fun for the audience after delegating tasks to agents and subagents, the **[vibe-games-v2](https://github.com/sapientcoffee/vibe-games-v2)** Antigravity plugin visualized every parallel workstream in real time:

![Vibe Games Multi-Agent Stage Demo - Standard View](docs/assets/christmas-stage-demo-standard.gif)

<details>
<summary><strong>View Alternate Sketch-Theme Stage Recording &amp; Repository Structure</strong></summary>

### Sketch Stage View

![Vibe Games Multi-Agent Stage Demo - Sketch View](docs/assets/christmas-stage-demo-sketch.gif)

### Repository Structure

```text
vibe-games-calgary/
├── .env.example                    # Environment template (MODEL_ID, ports, API/Vertex settings)
├── docs/
│   ├── assets/                     # Calgary Christmas sketch, walkthrough GIF, screenshots, stage GIFs
│   ├── CONTEXT_MANAGEMENT.md       # Deep dive: government site context & knowledge management (Demo vs. Prod)
│   ├── CUJ_BLUEPRINT.md            # As-Is bureaucratic friction vs. To-Be agentic journey
│   ├── SPEC.md                     # Lean architecture contract, routes, and guardrails
│   ├── STATE_CONTRACT.json         # Canonical shared state & Demo Mode payload
│   └── FEEDBACK.md                 # Interactive testing & polish notes
├── backend/                        # Slice 1: Shared FastAPI State & Mock Ministry Hub (:8000)
│   ├── server.py                   # FastAPI routes, 403 consent guard, topological wave executor
│   ├── persona_seed.json           # Seeded Dev Patel scenario state
│   └── test_smoke.py               # Automated API, OpenAPI, and 403 consent smoke tests
├── alberta-direct/                 # Slice 2: Google ADK 2.x Stage-Gated Agent (:8082)
│   ├── app/agent.py                # Workflow graph, planner, researcher, LazyOpenAPIToolset, callbacks
│   ├── app/fast_api_app.py         # ADK FastAPI + A2A entry point & /api/health
│   ├── deployment/terraform/       # GCP Terraform (Cloud Run v2 Agent, GCS, Logging Sink, BigQuery)
│   └── Dockerfile                  # Production container image (Python 3.12 + uv, port 8080)
├── frontend/                       # Slice 3: Government of Alberta Citizen Portal (:3000)
│   └── src/                        # React 19 UI, Demo/Live mode engine, Mermaid DAG, voice & modals
└── alberta-gov-plugin/             # Slice 4: SEP-1865 MCP App Plugin for Personal Agents
    ├── mcp_server.py               # 3 workflow tools + ui://alberta-workflow/flow resource
    └── ui/                         # Single-file MCP App UI bundle (@modelcontextprotocol/ext-apps)
```

</details>

---

## Disclaimer

This repository was created during a timed live coding competition (**Vibe Games 2: The Agentic Government Challenge**) and is shared **solely as architectural and UX inspiration**.

- **Do Not Run in Production As-Is:** This prototype uses in-memory state, mocked ministry endpoints, and fictional citizen personas. It has not undergone security, privacy, accessibility, or statutory compliance review.
- **Not an Official Government Service:** Independent competition prototype; not affiliated with or endorsed as an official product of the Government of Alberta, the Workers' Compensation Board of Alberta, or the Government of Canada.
- **No Responsibility or Liability:** Provided strictly **"AS IS"** without warranty of any kind, express or implied. The author accepts **no responsibility or liability whatsoever** for any use, adaptation, deployment, costs, or outcomes arising from this codebase.
