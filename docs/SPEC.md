# Alberta Direct: Workplace Injury Support - Lean Contract Spec

## 1. Architecture & Port Map (4-Slice Polyglot Stack)
- **Slice 1 (`backend/`, port `8000`)**: Shared FastAPI state hub, mocked ministry APIs with OpenAPI docstrings at `/openapi.json`, topological wave executor, CORS for `http://localhost:3000` and `http://localhost:8081`.
- **Slice 2 (`alberta-direct/`, port `8081`)**: Google ADK 2.x `google.adk.workflow.Workflow` (`adk web`) reading `os.getenv("MODEL_ID")` (verified fallback `gemini-4-neon`, fast `gemini-4-hydrogen`; never hardcoded in committed source).
- **Slice 3 (`frontend/`, port `3000`)**: React 19 + TypeScript + Tailwind CSS v4 Official Government of Alberta Citizen Portal (`alberta-direct` theme pack, `alberta_direct_workspace` archetype, inline Alberta Shield SVG favicon in `frontend/index.html`).
- **Slice 4 (`alberta-gov-plugin/`, stdio MCP + `ui://alberta-workflow/flow`)**: Deliverable SEP-1865 Antigravity MCP App plugin with official Alberta Shield `assets/logo.svg`.

## 2. Locked Personas, Goal & Anti-Scope
- **Hero Persona**: Dev Patel (41, ironworker in Edmonton, injured on a job site last week). Acting-For Delegate toggle supports spouse Priya Patel.
- **Definition of Done**: One submission opens the injury claim, starts 90% net income replacement, and books the first Edmonton medical and physiotherapy assessment so money flows while Dev recovers.
- **Public Grounding**: `https://www.wcb.ab.ca`, `https://www.alberta.ca/employment-standards`, `https://www.canada.ca/en/services/benefits/ei/ei-sickness.html`.
- **Anti-Scope (Pass 1)**: Physiotherapy extension appeals, surgical pre-approval, employer Occupational Health and Safety serious-incident filings, and live Alberta Open Data proxy (disabled).

## 3. FastAPI Endpoints (`backend/`, port `8000`)
- `GET /api/health`: HTTP 200 JSON (`status`, `live_ready`, `adk_reachable`, `agent_status`, `provider`, `model_id`; never `/healthz`).
- `GET /workflow-state` & `POST /workflow-state`: Read/merge `CITIZEN_STATE` (`plan_status`, `citizen_profile`, `emitted_artifacts`, `messages[]`, `active_cases[]`, `appointments[]`, `audit_receipts[]`).
- `POST /workflow/run`: Invokes live ADK `:8081` for the 3-stage flow (`response_type`: `"research" | "plan_review" | "execution" | "chat"`). Returns explicit errors when ADK is unreachable; never silently fakes success.
- `POST /webhook/proactive-trigger`: Simulates incoming trigger notifications from either an Emergency Department visit logged against Alberta Health Care Insurance Plan medical insurance or a discharge/paystub intake event populating `citizen_profile`.
- `POST /consent/approve`: Executes approved steps in topological waves via `depends_on`, calling idempotent `/ministries/*` handlers, hydrating Wave 2 with Wave 1 `emitted_artifacts`, pausing `manual_in_person` / `professional_review` nodes cleanly, and syncing `active_cases[]`.
- `POST /appointments/book`: Books Edmonton in-person clinic slot, updates `appointments[]`, `active_cases[]`, `qr_express_pass`, and `audit_receipts[]`.
- `POST /paper-form/select`: Records citizen choice to print and mail a pre-populated paper form instead of electronic cross-government sharing.
- `POST /conflicts/resolve` & `POST /reset`: Resolves profile conflicts and resets demo state cleanly.
- **5 Mocked Ministry Routes** (all guarded by `_verify_consent_grant` returning HTTP 403 without valid approval):
  1. `POST /ministries/wcb/worker-report` -> Emits `wcb_claim_number` (Worker Report of Injury, Form C060).
  2. `POST /ministries/wcb/employer-notice` -> Emits `employer_notice_id` (72-hour Employer Report of Injury, Form C040 prompt).
  3. `POST /ministries/wcb/income-replacement` -> Consumes `wcb_claim_number`; emits `payout_schedule_id` (90% net wage estimate).
  4. `POST /ministries/health/ois-appointment` -> Consumes `wcb_claim_number`; emits `ois_appointment_id` + QR Reception Pass (`manual_in_person`).
  5. `POST /ministries/federal/ei-sickness-bridge` -> Consumes `wcb_claim_number`; emits `ei_bridge_ref` (electronic or printable paper form, `shares_data_externally: true`).

## 4. ADK 2.x Workflow & MCP App Contracts
- **ADK (`alberta-direct/`)**: `Workflow` with sequential stage-gated routing (`START -> workflow_planner -> END` on `research`, `plan_review`, `chat`; `-> ministry_executor` ONLY on `execution` after citizen approval). Uses `BuiltInPlanner(thinking_config=ThinkingConfig(include_thoughts=True))`, `AgentTool`-isolated `google_search` researcher (4-tier domain guide: `alberta.ca`, `wcb.ab.ca`/`albertahealthservices.ca`, `canada.ca`, `edmonton.ca`, 1-2 domains/query), `session.state["citizen_profile"]` + `session.state["emitted_artifacts"]`, DAG `WorkflowPlan` (`depends_on`, `wave`, `execution_mode`, `assigned_actor`, `required_inputs`, `emitted_artifacts`), lazy `OpenAPIToolset` from `http://127.0.0.1:8000/openapi.json` (zero hardcoded wrappers), `before_tool_callback` (`request_confirmation` on `update_`, `submit_`, `register_`, `apply_`, `disburse_`, `book_`), and `after_tool_callback` syncing state to `/workflow-state`. Pass `LlmAgent` (never `Workflow`) to `to_mcp_server()`.
- **MCP App (`alberta-gov-plugin/`)**: Scenario-agnostic tools `run_citizen_workflow`, `approve_pending_action`, `show_workflow_status` returning plain-language `content` + `structuredContent`. Resource `ui://alberta-workflow/flow` (`text/html;profile=mcp-app`) single-file bundle via `@modelcontextprotocol/ext-apps` + `vite-plugin-singlefile` calling `app.callServerTool()` (never `fetch()`).

## 5. Official GoA Portal UX, Modes & Guardrails
- **Theme & Layout**: `alberta-direct` pack + scoped `.goa-*` components + bundled Alberta Shield/wordmark SVGs. `Home` runs 3-stage chat: (1) centered Research & Advise with `Build My Plan`, (2) `40/60` Split Plan Review before execution, (3) Approve & Execute. `Active Cases` renders a collapsible case list. In-person steps offer `Make an Appointment`; cross-ministry/federal steps offer `View Printable Paper Form` modal with `I Will Mail This Myself`.
- **Legibility & Plain Language**: `1280x720` projector legibility (`html 16px`, `body >= 15px`, zero sub-12px classes, `>= 44px` primary CTAs, `0px` mobile overflow at `390x844`, `Alt+R` Reset). Spell out full provincial/federal program names with NO bare acronyms; keep internal rubric labels (`L3/L4/L5`) out of citizen UI. Citizen Approval Gate sits above `y = 700px`; 3-tab Receipts + QR Reception Pass + Connected Assistant proof; Policy & Data Minimization drawer; My Data & Conflicts radio resolver; EN/FR + Web Speech API voice + multipart FormData upload.
- **Explicit Demo vs. Live Modes**: Header toggle `mode-fixture-button` (Demo: 100% self-contained from `docs/STATE_CONTRACT.json`) vs `mode-live-button` (Live: connects to `:8000` and `:8081` with live connection badges and explicit error banner, zero silent fallback).
- **Real vs. Mocked Ledger**: Real = Gemini reasoning, live web search grounding, FastAPI state/OpenAPI, ADK 2.x workflow/callbacks, SEP-1865 MCP App UI. Mocked = 5 transactional ministry endpoints, clinic slot booking, direct deposit schedule, federal bridge filing.
- **Core `data-testid` Hooks (20)**: `nav-home`, `nav-active-cases`, `nav-conflicts`, `home-chat-input`, `home-chat-submit`, `build-plan-btn`, `proactive-launch-cta`, `proactive-trigger-btn`, `consent-approve-btn`, `paper-form-btn`, `print-paper-form-btn`, `choose-paper-mail-btn`, `book-appointment-btn`, `confirm-appointment-btn`, `receipts-drawer-toggle`, `audit-drawer-toggle`, `tool-trace-card`, `demo-reset-btn`, `mode-live-button`, `mode-fixture-button`.
