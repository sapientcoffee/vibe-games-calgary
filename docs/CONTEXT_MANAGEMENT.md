# Context Management & Government Knowledge Architecture (Demo vs. Production)

During **Vibe Games 2: The Agentic Government Challenge**, one of the judges raised a core production engineering question:

> **How do you manage context across thousands of `alberta.ca` pages, federal `canada.ca` services, Crown agency portals, and other government sites that are difficult or restricted to search, without losing accuracy, hitting search limits, or blowing up token budgets?**

This document details exactly how context is managed in the 65-minute prototype today, where live web search breaks down at public-sector scale, and how to evolve the same ADK 2.x architecture into an auditable, high-precision production platform on Google Cloud.

---

## 1. How Context Management Works Today (in the Demo)

To fit inside a 65-minute live build while staying fast, grounded, and low-token, the prototype splits context across four deliberately scoped layers:

### A. Structured "Tell It Once" Session State (Instead of Raw Transcript Dumping)
- **Shared Hub State (`backend/server.py`)**: Citizen facts live in a structured `CITIZEN_STATE` dictionary rather than relying on the LLM to re-read long chat histories. When invoking the ADK agent (`_invoke_live_adk`), the backend initializes the session with only three structured keys: `citizen_profile`, `emitted_artifacts`, and `plan_status`.
- **Compact Turn Directives**: Each user turn is prefixed with short routing metadata (`[STAGE_INTENT=...]`, `[PLAN_STATUS=...]`, `[COMMUNICATION_PROFILE: ...]`) instead of injecting raw UI state.
- **Selective ADK State Injection (`alberta-direct/app/agent.py`)**: Both `workflow_planner` and `ministry_executor` read only targeted template variables (`{citizen_profile?}`, `{workflow_plan?}`, `{emitted_artifacts?}`), ensuring Wave 2 tools automatically receive Wave 1 outputs (such as `wcb_claim_number`) without forcing the citizen to repeat information.

### B. One-Shot Document Context Compression (`POST /workflow/upload`)
- When a citizen uploads a discharge slip, physician note, or paystub, `_extract_document_with_gemini()` runs a fast, one-time multimodal extraction call (`FAST_MODEL_ID`, strict JSON schema, `max_output_tokens=600`).
- Only the distilled structured fields (`injury_summary`, `facility_or_issuer`, `date_noted`, `employer_or_earnings`) are merged into `citizen_profile`. Raw images and PDFs are never re-attached on every subsequent conversation turn.

### C. `AgentTool`-Isolated Web Search + Loop Guard (`alberta_policy_researcher`)
- Live web research is isolated in a dedicated sub-agent (`alberta_policy_researcher`) invoked via `AgentTool`, so raw web search results never pollute `workflow_planner`'s main conversation history.
- **4-Tier Jurisdictional Domain Guide**: Rather than cramming dozens of domains into one giant `OR` query, the researcher prompt organizes domains into four tiers and restricts each query to **1 to 2 relevant domains**:
  - **Tier 1 (Provincial)**: `site:alberta.ca`
  - **Tier 2 (Crown & Agencies)**: `site:wcb.ab.ca`, `site:afsc.ca`, `site:albertahealthservices.ca`
  - **Tier 3 (Federal)**: `site:canada.ca`
  - **Tier 4 (Municipal)**: `site:edmonton.ca`, `site:calgary.ca`, `site:reddeer.ca`
- **Strict Token & Call Caps**: The researcher runs on `FAST_MODEL_ID` with `max_output_tokens=1024` and low thinking effort, returning a 4 to 6 bullet summary with direct `https://` citations. A `before_model_callback` (`stop_redundant_research_callback`) strips `alberta_policy_researcher` from the tool list after a single call per turn to prevent search loops.

### D. Scoped API Schema Context (`LazyOpenAPIToolset`)
- Instead of injecting API specifications into prompts, `LazyOpenAPIToolset` fetches `http://127.0.0.1:8000/openapi.json` lazily, filters strictly to `/ministries/*` and `/appointments/*`, and binds those tools **only** to `ministry_executor`. Stage 1 (`research`) and Stage 2 (`plan_review`) never carry transactional tool schemas in context.

---

## 2. Where Live Web Search Breaks Down at Government Scale

Live `google_search` with `site:` operators is ideal for a rapid prototype, but it hits hard limits when operating across an entire provincial and federal service catalog:

1. **Search Operator & Multi-Domain Limits**: Spanning 70+ `alberta.ca` services, Crown corporations, municipal bylaws, and federal departments (`canada.ca`, Service Canada, Canada Revenue Agency) cannot be expressed reliably with `site:` filters without degrading recall or hitting query constraints.
2. **Crawl-Limited, WAF-Protected & JS-Rendered Portals**: Many government websites enforce strict `robots.txt` policies, bot/WAF rate limiting, session-gated calculators, or single-page web apps that public web indexes either skip, throttle, or cache as stale copies.
3. **Deep PDFs, Forms & Statutory Tables**: Critical eligibility thresholds (for example, the 2026 Workers' Compensation Board of Alberta `$110,900` maximum insurable earnings, 72-hour employer and 48-hour physician reporting clocks, Form C060/C040/C050 instructions, or Assured Income for the Severely Handicapped policy manuals) often live inside multi-page PDFs and tables that search snippets truncate or strip of formatting.
4. **Legal Defensibility, Freshness & Versioning**: In public-sector production, citing an unversioned search snippet is not auditable. Ministries must prove *which effective-dated policy version* backed an automated recommendation on a specific date.
5. **Tool Context Bloat & Long-Running Claims**: Binding 70 to 1,100+ ministry endpoints directly into one agent's tool list degrades tool-call accuracy, and in-memory sessions cannot span multi-week injury claims or horizontally scaled Cloud Run instances.

---

## 3. Production Architecture on Google Cloud

In production, `alberta_policy_researcher` keeps its clean `AgentTool` boundary, but swaps its single `google_search` call for a **4-Tier Authoritative Knowledge Stack** paired with **durable, privacy-scoped citizen and tool context**.

```mermaid
flowchart TB
    subgraph Ingestion["Authoritative Knowledge Ingestion (Offline & Event-Driven)"]
        CMS["Tier 1: First-Party Government Sources\nalberta.ca CMS Webhooks, open.alberta.ca CKAN,\nKing's Printer, wcb.ab.ca, AHS Feeds"]
        ExtGov["Tier 2: External & Search-Limited Sources\ncanada.ca, Service Canada, CRA,\nMunicipal Open Data & Sitemaps"]
        Rules["Tier 3: Ministry Policy Owners\nApproved Statutory Rules, Caps, Deadlines\n& Uncrawlable Portal Guidance"]
    end

    subgraph Pipeline["Google Cloud Processing & Indexing"]
        EventPipe["Eventarc + Cloud Scheduler\nCloud Run Ingestion Jobs\n(robots.txt, ETag, Rate-Limited)"]
        DocAI["Document AI\nLayout & Table Extraction\nfor PDF Forms & Policy Manuals"]
        VAISearch["Vertex AI Search / RAG Engine\nFirst-Party & Curated External Data Stores\nHybrid Vector + BM25 + Reranker"]
        RuleStore["Policy-as-Data Store\nCloud SQL / Firestore\nVersioned Effective-Dated Rules"]
        LiveWeb["Tier 4: Live Web Search\nBreaking Emergencies Fallback Only"]
    end

    subgraph Runtime["ADK 2.x Runtime (Cloud Run v2 Agent Identity)"]
        DLP["Cloud DLP Ingress/Egress\nPII Tokenization -> vault:// Tokens"]
        Sessions["Cloud SQL / Vertex AI Sessions\nWorking Window + Rolling Compaction\n+ Encrypted Citizen Vault"]
        Planner["workflow_planner + Context Cache\nCached GoA Style Guide & Taxonomy"]
        ResearchAgent["alberta_policy_researcher (AgentTool)\nTiered Retrieval + Provenance Badges"]
        ToolRouter["Semantic Tool Router\nApigee API Hub / Ministry MCP Catalog\nLoads 3-8 Relevant Schemas Only"]
        Executor["ministry_executor\nPer-Step Data Minimization\n+ HITL Confirmation"]
    end

    CMS --> EventPipe
    ExtGov --> EventPipe
    EventPipe --> DocAI
    DocAI --> VAISearch
    Rules --> RuleStore

    DLP --> Planner
    Sessions <--> Planner
    Planner -->|"AgentTool"| ResearchAgent
    ResearchAgent -->|"1. Deterministic Check"| RuleStore
    ResearchAgent -->|"2. Hybrid Search"| VAISearch
    ResearchAgent -->|"3. Emergency Fallback"| LiveWeb

    Planner --> ToolRouter
    ToolRouter -->|"Scoped OpenAPI Tools"| Executor
    Sessions <-->|"Only required_inputs"| Executor
```

### A. Solving `alberta.ca`, Federal (`canada.ca`) & Search-Limited Sites (4-Tier Knowledge Stack)

#### Tier 1: First-Party Push Ingestion (Never Scrape Your Own Government Sites)
- **How it works**: The Government of Alberta controls the `alberta.ca` CMS publishing pipeline, `open.alberta.ca` (CKAN), Alberta King's Printer legislation feeds, and direct agency syndication from Crown corporations (`wcb.ab.ca`, `albertahealthservices.ca`, `afsc.ca`).
- **Pipeline**: Publishing events trigger **Eventarc -> Cloud Run Jobs -> Cloud Storage -> Document AI** (preserving tables and form fields inside multi-page PDFs), indexing directly into **Vertex AI Search / Vertex AI RAG Engine**.
- **Governance Metadata**: Every indexed chunk carries mandatory metadata fields: `jurisdiction`, `ministry`, `program_id`, `form_codes`, `effective_date`, `expiry_date`, `language` (`en | fr`), `canonical_url`, and `version_hash`. Stale or superseded policies are automatically filtered out at query time.

#### Tier 2: Curated External Corpus for Federal (`canada.ca`), Municipal & Crawl-Limited Sites
- **Official Feeds & Sitemaps First**: Pull structured public datasets and sitemaps (`open.canada.ca`, Service Canada/ESDC updates, `data.edmonton.ca`, `data.calgary.ca`) via scheduled **Cloud Scheduler + Cloud Run Jobs** with polite rate limits, `ETag` / `If-Modified-Since` conditional fetches, and strict `robots.txt` compliance.
- **Vertex AI Search Website Data Stores**: For crawlable federal/municipal documentation trees (such as `canada.ca/en/services/benefits/ei/*`), configure allowlisted URL include/exclude patterns inside Vertex AI Search rather than relying on live `site:` web search. Citizen queries hit your pre-indexed, low-latency Vertex AI data store instead of hitting third-party government WAFs in real time.

#### Tier 3: Deterministic "Policy-as-Data" Store (Solving Uncrawlable & High-Stakes Rules)
- Some pages are intentionally behind logins, interactive calculators, bot protection, or carry strict legal thresholds where LLM paraphrasing is risky.
- Maintain **ministry-signed Policy Cards** (structured JSON/YAML or Open Knowledge Format bundles) in **Cloud SQL / Firestore** containing exact legal constants:
  - Reporting deadlines (72-hour Employer Form C040, 48-hour Physician Form C050).
  - Annual benefit formulas and caps (90% net earnings, `$110,900` 2026 maximum, 27-week job-protected leave threshold).
  - Verified mailing addresses, form codes (`SC-INS-5140-BRIDGE`), and in-person eligibility rules.
- `alberta_policy_researcher` queries this deterministic rule store first, guaranteeing exact figures even if an external website is unreachable or blocks crawlers.

#### Tier 4: Controlled Live Web Search (Emergency Fallback Only)
- Keep `google_search` exclusively for rapidly changing public notices not yet in the indexed corpus (such as active wildfire evacuation routes or same-day clinic closures).
- Surface provenance transparently in the Citizen Portal Receipts Drawer: **Verified Provincial Policy (Versioned)** vs. **Curated External Index** vs. **Live Public Web Lookup**.

#### Retrieval Quality & Token Efficiency
- **Hybrid Search (Vector + BM25) + Semantic Reranking**: Dense vectors capture plain-language citizen phrasing (*"I hurt my back on a steel site"*), while BM25 keyword search guarantees exact hits on form codes (`Form C060`, `T5007`, `SC-INS-5140`). A reranker trims results to the top 3 to 5 authoritative passages before returning them from `AgentTool`.
- **Gemini Explicit Context Caching (Vertex AI)**: Pin stable, high-reuse instructions (GoA Plain-Language Style Guide, full-name acronym glossary, cross-ministry routing taxonomy) in Vertex AI Context Caching so every turn pays minimal input latency and cost.

---

### B. Production Citizen, Session & Tool Context Management

1. **Durable Multi-Week Sessions + Context Compaction**
   - Point `SESSION_SERVICE_URI` (already wired in `alberta-direct/app/app_utils/services.py`) to **Cloud SQL for PostgreSQL** (`asyncpg`) or **Vertex AI Agent Engine Sessions + Memory Bank**, backed by **Cloud Storage (`GcsArtifactService`)** for uploaded paperwork.
   - Keep only the most recent **6 to 8 conversation turns** verbatim in the prompt window; run asynchronous **rolling context compaction** on older turns while storing durable facts in the structured Citizen Vault. This keeps latency constant across a 2-week claim approval or a 27-week recovery leave.

2. **Per-Step Data Minimization & PII Tokenization**
   - Enforce least-privilege context slicing: when `ministry_executor` runs a step, inject **only** the `citizen_profile` fields listed in that step's `required_inputs` (for example, the clinic booking step never receives bank transit digits in its context).
   - Run **Cloud DLP (Sensitive Data Protection)** on ingress so raw identifiers (Alberta Health Care Insurance Plan number, Social Insurance Number, direct deposit numbers) are replaced with opaque vault references (`vault://citizen/bank_7342`) inside LLM prompts and detokenized only inside the **Apigee / Ministry Gateway** after server-side `consent_grant_id` validation.
   - Retain `OTEL_INSTRUMENTATION_GENAI_CAPTURE_MESSAGE_CONTENT=NO_CONTENT` and `ADK_CAPTURE_MESSAGE_CONTENT_IN_SPANS=false` (already enabled in `alberta-direct/deployment/terraform/single-project/service.tf`) so OpenTelemetry traces and BigQuery telemetry never store raw citizen personal details.

3. **Semantic Tool Routing Across 70+ Services**
   - In the demo, `LazyOpenAPIToolset` loads 5 endpoints from one local `/openapi.json`. In production across ~70+ Alberta.ca services (or 1,000+ cross-government actions), loading every OpenAPI schema into context is unworkable.
   - Register ministry OpenAPI specs and MCP servers in **Apigee API Hub**. After `workflow_planner` identifies the target programs, a lightweight **Semantic Tool Router** retrieves *only* the 3 to 8 OpenAPI tool definitions needed for the approved execution wave and binds them dynamically to `ministry_executor`.

---

## 4. Summary: Demo vs. Production Context Management

| Context Dimension | 65-Minute Demo Implementation | Production on Google Cloud |
| :--- | :--- | :--- |
| **Provincial (`alberta.ca`) & Crown Pages** | Live `google_search` in `AgentTool` with 1 to 2 domain `site:` scoping | First-party CMS/CKAN push webhooks -> Eventarc -> Document AI -> Vertex AI Search with `effective_date` & `version_hash` |
| **Federal (`canada.ca`) & Search-Limited Sites** | Best-effort `site:canada.ca` search + seeded policy citations | Scheduled Open Data/sitemap syncs (`ETag`/`robots.txt`) + Vertex AI Search Website Data Stores + ministry-approved **Policy-as-Data** rules for uncrawlable/high-stakes rules |
| **Breaking / Unindexed Info** | Same `google_search` sub-agent | Tier 4 live web search fallback only, explicitly badged in UI |
| **Retrieval & Token Budgets** | `max_output_tokens=1024`, 1-call `before_model_callback` loop guard | Hybrid Vector + BM25 + Reranker + Vertex AI Explicit Context Caching |
| **Citizen & Case Memory** | In-memory `CITIZEN_STATE` + ADK `InMemorySessionService` | Cloud SQL (`SESSION_SERVICE_URI`) / Vertex AI Sessions + rolling turn compaction + `GcsArtifactService` |
| **PII & Data Minimization** | Masked fields in UI/callbacks + `NO_CONTENT` OTel flags in Terraform | Per-step `required_inputs` context slicing + Cloud DLP `vault://` tokenization detokenized only at Apigee after consent |
| **Ministry Tool Schemas** | `LazyOpenAPIToolset` filtering 5 routes from `:8000/openapi.json` | Apigee API Hub / Ministry MCP Registry + Semantic Tool Router loading 3 to 8 schemas per wave |
