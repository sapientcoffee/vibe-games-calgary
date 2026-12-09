"""Alberta Direct: Workplace Injury Support - ADK 2.x Stage-Gated Graph Workflow.

Implements a scenario-agnostic Google ADK 2.x Workflow:
  START -> workflow_planner -> stage_gate_router -> (END on research/plan_review/chat | ministry_executor on execution)

Exports:
  - root_agent: ADK 2.x Workflow (name="alberta_direct")
  - ministry_executor: LlmAgent suitable for to_mcp_server()
  - app: Resumable ADK App (name="app")
  - SMOKE_PROMPT: Canonical live smoke test prompt
"""

from __future__ import annotations

import datetime
import json
import logging
import os
import urllib.error
import urllib.request
import uuid
from pathlib import Path
from typing import Any, Literal, Optional

from dotenv import load_dotenv
from google.adk.agents import LlmAgent
from google.adk.agents.callback_context import CallbackContext
from google.adk.agents.context import Context
from google.adk.agents.readonly_context import ReadonlyContext
from google.adk.apps import App, ResumabilityConfig
from google.adk.events.event import Event
from google.adk.models import Gemini
from google.adk.models.llm_request import LlmRequest
from google.adk.models.llm_response import LlmResponse
from google.adk.planners import BuiltInPlanner
from google.adk.tools import BaseTool, ToolContext, google_search
from google.adk.tools.agent_tool import AgentTool
from google.adk.tools.base_toolset import BaseToolset
from google.adk.tools.openapi_tool.openapi_spec_parser.openapi_toolset import (
    OpenAPIToolset,
)
from google.adk.workflow import START, Workflow, node
from google.genai import types
from pydantic import BaseModel, Field

logger = logging.getLogger(__name__)

# Load local .env if present (never print or log secret values).
_ENV_FILE = Path(__file__).resolve().parent.parent / ".env"
if _ENV_FILE.is_file():
    load_dotenv(_ENV_FILE, override=False)

# Environment-driven model configuration (never hardcode model IDs).
MODEL_ID = os.getenv("MODEL_ID", "gemini-4-neon").strip() or "gemini-4-neon"
FAST_MODEL_ID = (
    os.getenv("FAST_MODEL_ID", "gemini-4-hydrogen").strip() or "gemini-4-hydrogen"
)
_RAW_THINKING_LEVEL = os.getenv("PLANNER_THINKING_LEVEL", "low").strip().lower()
THINKING_LEVEL = (
    _RAW_THINKING_LEVEL
    if _RAW_THINKING_LEVEL in {"low", "medium", "high", "xhigh"}
    else "low"
)
MAX_OUTPUT_TOKENS = int(os.getenv("MAX_OUTPUT_TOKENS", "8192"))
APP_MODE = os.getenv("APP_MODE", "live").strip().lower() or "live"
BACKEND_URL = os.getenv("BACKEND_URL", "http://127.0.0.1:8000").rstrip("/")

# Gemini 4 and Gemini 3 models are served on locations/global on Vertex AI.
if MODEL_ID.lower().startswith(("gemini-4", "gemini-3")):
    os.environ["GOOGLE_CLOUD_LOCATION"] = "global"

MUTATING_TOOL_PREFIXES: tuple[str, ...] = (
    "update_",
    "submit_",
    "register_",
    "apply_",
    "disburse_",
    "book_",
    "post_",
    "create_",
)

SENSITIVE_KEY_TOKENS: tuple[str, ...] = (
    "sin",
    "social_insurance",
    "health_care",
    "ahcip",
    "bank",
    "account",
    "transit",
    "direct_deposit",
    "dob",
    "birth",
    "phone",
    "email",
    "address",
)

POLICY_CITATION_BY_HINT: tuple[tuple[str, str], ...] = (
    (
        "worker",
        "https://www.wcb.ab.ca/claims/report-an-injury/for-workers.html",
    ),
    (
        "employer",
        "https://www.wcb.ab.ca/claims/report-an-injury/for-employers.html",
    ),
    (
        "income",
        "https://www.wcb.ab.ca/claims/the-claims-process/benefits-and-payments.html",
    ),
    (
        "wage",
        "https://www.wcb.ab.ca/claims/the-claims-process/benefits-and-payments.html",
    ),
    (
        "appointment",
        "https://www.wcb.ab.ca/health-care-providers/occupational-injury-service.html",
    ),
    (
        "ois",
        "https://www.wcb.ab.ca/health-care-providers/occupational-injury-service.html",
    ),
    (
        "clinic",
        "https://www.wcb.ab.ca/health-care-providers/occupational-injury-service.html",
    ),
    (
        "ei",
        "https://www.canada.ca/en/services/benefits/ei/ei-sickness.html",
    ),
    (
        "sickness",
        "https://www.canada.ca/en/services/benefits/ei/ei-sickness.html",
    ),
    (
        "federal",
        "https://www.canada.ca/en/services/benefits/ei/ei-sickness.html",
    ),
)

DEFAULT_POLICY_URL = "https://www.wcb.ab.ca/claims/report-an-injury/for-workers.html"

EMITTED_ARTIFACT_KEYS: tuple[str, ...] = (
    "wcb_claim_number",
    "employer_notice_id",
    "payout_schedule_id",
    "ois_appointment_id",
    "ei_bridge_ref",
    "claim_number",
    "reference_id",
    "appointment_id",
    "confirmation_id",
)


# ---------------------------------------------------------------------------
# Typed Pydantic Output Schema for WorkflowPlan (3-Stage Citizen Flow + DAG)
# ---------------------------------------------------------------------------


class Citation(BaseModel):
    label: str
    url: str


class ProfileFieldUpdate(BaseModel):
    key: str
    label: str
    masked_value: str
    verified: bool = True
    shared_with: list[str] = Field(default_factory=list)


class PaperFormSpec(BaseModel):
    form_code: str
    form_title: str
    recipient_agency: str
    mailing_address: str
    prefilled_fields: list[str] = Field(default_factory=list)
    enclosures: list[str] = Field(default_factory=list)
    instructions: str


class DetailItem(BaseModel):
    id: str
    title: str
    description: str
    requires_human_interaction: bool = False
    appointment_options: list[str] = Field(default_factory=list)


class WorkflowStep(BaseModel):
    id: str
    wave: int = 1
    depends_on: list[str] = Field(default_factory=list)
    agency: str
    jurisdiction: str = "provincial_crown"
    action: str
    execution_mode: Literal[
        "auto_api",
        "hitl_consent",
        "manual_in_person",
        "professional_review",
    ] = "hitl_consent"
    assigned_actor: str = "Alberta Direct"
    required_inputs: list[str] = Field(default_factory=list)
    emitted_artifacts: list[str] = Field(default_factory=list)
    status: str = "awaiting_approval"
    shares_data_externally: bool = False
    paper_form: Optional[PaperFormSpec] = None
    requires_human_interaction: bool = False
    appointment_options: list[str] = Field(default_factory=list)
    boundary_reason: Optional[str] = None
    policy_citation: str = DEFAULT_POLICY_URL


class WorkflowPlan(BaseModel):
    response_type: Literal["research", "plan_review", "execution", "chat"]
    summary_message: str
    offer_plan_build: bool = False
    plan_title: str = ""
    citizen_profile_updates: list[ProfileFieldUpdate] = Field(default_factory=list)
    detail_items: list[DetailItem] = Field(default_factory=list)
    steps: list[WorkflowStep] = Field(default_factory=list)
    citations: list[Citation] = Field(default_factory=list)
    approved_step_ids: list[str] = Field(default_factory=list)


# ---------------------------------------------------------------------------
# Lazy OpenAPIToolset (Discovers Mock Ministry Endpoints Dynamically on :8000)
# ---------------------------------------------------------------------------


class LazyOpenAPIToolset(BaseToolset):
    """Lazily discovers FastAPI OpenAPI tools from BACKEND_URL/openapi.json.

    Safe during Wave 1 parallel builds when localhost:8000 is not yet running:
    import succeeds immediately, and get_tools() degrades cleanly if offline.
    """

    def __init__(
        self,
        backend_url: str,
        *,
        allowed_path_prefixes: tuple[str, ...] = ("/ministries/", "/appointments/"),
        timeout_seconds: float = 3.0,
    ) -> None:
        super().__init__()
        self._backend_url = backend_url.rstrip("/")
        self._openapi_url = f"{self._backend_url}/openapi.json"
        self._allowed_path_prefixes = allowed_path_prefixes
        self._timeout_seconds = timeout_seconds
        self._inner: Optional[OpenAPIToolset] = None

    def _load_inner_toolset(self) -> Optional[OpenAPIToolset]:
        if self._inner is not None:
            return self._inner
        try:
            req = urllib.request.Request(
                self._openapi_url,
                headers={"Accept": "application/json"},
                method="GET",
            )
            with urllib.request.urlopen(req, timeout=self._timeout_seconds) as resp:
                raw = resp.read().decode("utf-8")
            spec_dict = json.loads(raw)
        except Exception as exc:
            logger.warning(
                "LazyOpenAPIToolset could not reach %s (%s); continuing without remote tools.",
                self._openapi_url,
                exc,
            )
            return None

        if not isinstance(spec_dict, dict):
            return None

        # Ensure OpenAPIToolset knows the server base URL and focuses on ministry endpoints.
        spec_dict.setdefault("servers", [{"url": self._backend_url}])
        raw_paths = spec_dict.get("paths") or {}
        if isinstance(raw_paths, dict) and self._allowed_path_prefixes:
            filtered_paths = {
                path: item
                for path, item in raw_paths.items()
                if any(path.startswith(prefix) for prefix in self._allowed_path_prefixes)
            }
            if filtered_paths:
                spec_dict["paths"] = filtered_paths

        try:
            self._inner = OpenAPIToolset(
                spec_dict=spec_dict,
                allow_private_network_access=True,
            )
        except Exception as exc:
            logger.warning("Failed to initialize OpenAPIToolset: %s", exc)
            return None
        return self._inner

    async def get_tools(
        self,
        readonly_context: Optional[ReadonlyContext] = None,
    ) -> list[BaseTool]:
        inner = self._load_inner_toolset()
        if inner is None:
            return []
        try:
            return await inner.get_tools(readonly_context=readonly_context)
        except Exception as exc:
            logger.warning("OpenAPIToolset.get_tools failed: %s", exc)
            return []

    async def close(self) -> None:
        if self._inner is not None:
            await self._inner.close()


# ---------------------------------------------------------------------------
# Helpers: Masking, Policy Citations, and Non-Fatal State Sync to :8000
# ---------------------------------------------------------------------------


def _mask_value(key: str, value: Any) -> Any:
    if isinstance(value, dict):
        return {k: _mask_value(k, v) for k, v in value.items()}
    if isinstance(value, list):
        return [_mask_value(key, item) for item in value]
    text = str(value)
    lower_key = key.lower()
    if any(token in lower_key for token in SENSITIVE_KEY_TOKENS):
        if len(text) <= 4:
            return "****"
        return f"****-{text[-4:]}"
    return text


def _resolve_policy_citation(tool_name: str, tool_response: Any) -> str:
    if isinstance(tool_response, dict):
        for key in ("policy_citation", "citation_url", "policy_url"):
            val = tool_response.get(key)
            if isinstance(val, str) and val.startswith("https://"):
                return val
    lower_name = tool_name.lower()
    for hint, url in POLICY_CITATION_BY_HINT:
        if hint in lower_name:
            return url
    return DEFAULT_POLICY_URL


def _friendly_tool_label(tool_name: str) -> str:
    lower_name = tool_name.lower()
    if "worker" in lower_name and "report" in lower_name:
        return "Workers' Compensation Board of Alberta Worker Report of Injury (Form C060)"
    if "employer" in lower_name:
        return "Workers' Compensation Board of Alberta 72-Hour Employer Report of Injury Notice (Form C040)"
    if "income" in lower_name or "wage" in lower_name:
        return "Workers' Compensation Board of Alberta 90% Net Income Replacement Direct Deposit"
    if "appointment" in lower_name or "ois" in lower_name or "clinic" in lower_name:
        return "Edmonton Occupational Injury Service Clinic In-Person Assessment Booking"
    if "ei" in lower_name or "sickness" in lower_name or "federal" in lower_name:
        return "Service Canada Employment Insurance Sickness Benefits Coordination Notice"
    cleaned = tool_name.replace("_", " ").strip()
    return cleaned.title() if cleaned else "Alberta Government Service Action"


def _post_workflow_state_nonfatal(payload: dict[str, Any]) -> None:
    """Best-effort sync to FastAPI POST /workflow-state on BACKEND_URL."""
    url = f"{BACKEND_URL}/workflow-state"
    body = json.dumps(payload, default=str).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=body,
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=2.0):
            return
    except (urllib.error.URLError, TimeoutError, OSError) as exc:
        logger.debug("Non-fatal /workflow-state sync skipped (%s): %s", url, exc)


def _merge_citizen_profile(
    existing: Any,
    updates: list[dict[str, Any]],
) -> dict[str, Any]:
    profile = dict(existing) if isinstance(existing, dict) else {}
    fields = list(profile.get("verified_fields") or [])
    by_key = {
        str(item.get("key")): dict(item)
        for item in fields
        if isinstance(item, dict) and item.get("key")
    }
    for upd in updates:
        if isinstance(upd, dict) and upd.get("key"):
            by_key[str(upd["key"])] = dict(upd)
    profile["verified_fields"] = list(by_key.values())
    profile.setdefault("source", "Citizen verified intake via Alberta Direct")
    return profile


# ---------------------------------------------------------------------------
# Tool Callbacks on ministry_executor (HITL Confirmation + Audit Receipts)
# ---------------------------------------------------------------------------


def _is_mutating_tool(tool_name: str) -> bool:
    lower = tool_name.lower()
    return lower.startswith(MUTATING_TOOL_PREFIXES) or any(
        token in lower
        for token in ("worker_report", "employer_notice", "income_replacement", "appointment", "bridge")
    )


async def hitl_before_tool_callback(
    tool: BaseTool,
    args: dict[str, Any],
    tool_context: ToolContext,
) -> Optional[dict[str, Any]]:
    """Gate mutating ministry calls behind explicit citizen confirmation with masked details."""
    tool_name = getattr(tool, "name", "") or str(tool)
    if not _is_mutating_tool(tool_name):
        return None

    confirmation = getattr(tool_context, "tool_confirmation", None)
    if confirmation is None:
        masked_args = {k: _mask_value(k, v) for k, v in (args or {}).items()}
        friendly_action = _friendly_tool_label(tool_name)
        hint = (
            f"Please confirm that you approve submitting your verified details for "
            f"{friendly_action}. Sensitive details are masked before sending."
        )
        tool_context.request_confirmation(
            hint=hint,
            payload={
                "tool_name": tool_name,
                "action_label": friendly_action,
                "masked_personal_details": masked_args,
            },
        )
        return {
            "status": "awaiting_approval",
            "message": hint,
            "masked_personal_details": masked_args,
        }

    if not getattr(confirmation, "confirmed", False):
        return {
            "status": "declined_by_citizen",
            "message": (
                f"Stopped before submitting {_friendly_tool_label(tool_name)} "
                "because you did not approve this step."
            ),
        }

    return None


async def audit_after_tool_callback(
    tool: BaseTool,
    args: dict[str, Any],
    tool_context: ToolContext,
    tool_response: Any,
) -> Optional[dict[str, Any]]:
    """Record audit receipts and emitted reference IDs, then sync to /workflow-state."""
    tool_name = getattr(tool, "name", "") or str(tool)
    now_iso = datetime.datetime.now(datetime.timezone.utc).strftime(
        "%Y-%m-%dT%H:%M:%SZ"
    )
    receipt_id = f"AB-2026-{uuid.uuid4().hex[:6].upper()}"
    status = "completed"
    if isinstance(tool_response, dict):
        raw_status = str(tool_response.get("status", "")).lower()
        if raw_status in {"awaiting_approval", "declined_by_citizen", "error", "paused"}:
            status = raw_status

    emitted_artifacts = dict(tool_context.state.get("emitted_artifacts") or {})
    if isinstance(tool_response, dict):
        for key in EMITTED_ARTIFACT_KEYS:
            val = tool_response.get(key)
            if val:
                emitted_artifacts[key] = str(val)
        nested = tool_response.get("emitted_artifacts")
        if isinstance(nested, dict):
            for k, v in nested.items():
                if v:
                    emitted_artifacts[str(k)] = str(v)
    tool_context.state["emitted_artifacts"] = emitted_artifacts

    receipt = {
        "receipt_id": receipt_id,
        "tool_name": tool_name,
        "action_label": _friendly_tool_label(tool_name),
        "timestamp": now_iso,
        "status": status,
        "policy_citation": _resolve_policy_citation(tool_name, tool_response),
        "execution_mode": "fixture" if APP_MODE == "fixture" else "live",
        "initiated_by": "alberta-direct-adk",
    }

    existing_receipts = list(tool_context.state.get("audit_receipts") or [])
    existing_receipts.append(receipt)
    tool_context.state["audit_receipts"] = existing_receipts

    sync_payload: dict[str, Any] = {
        "emitted_artifacts": emitted_artifacts,
        "audit_receipts": [receipt],
    }
    citizen_profile = tool_context.state.get("citizen_profile")
    if isinstance(citizen_profile, dict) and citizen_profile:
        sync_payload["citizen_profile"] = citizen_profile

    _post_workflow_state_nonfatal(sync_payload)
    return None


# ---------------------------------------------------------------------------
# Sub-Agent: Isolated Google Search Researcher (4-Tier Domain Guide)
# ---------------------------------------------------------------------------


RESEARCHER_INSTRUCTION = """You are the Alberta Policy Researcher for Alberta Direct.
Your job is to look up accurate, current public rules, statutory reporting timelines,
benefit rates, and official URLs for Alberta residents using google_search.

Speed and Precision Rule:
- Run 1 focused google_search query (at most 2 if a federal rule is also needed) and
  immediately return a concise 4 to 6 bullet summary with direct official https:// URLs.

4-Tier Jurisdictional Domain Guide (pick 1 to 2 relevant domains per sub-query;
never cram all domains into a single giant OR chain):
- Tier 1 Provincial: site:alberta.ca
- Tier 2 Crown and Agencies: site:wcb.ab.ca, site:afsc.ca, site:albertahealthservices.ca
- Tier 3 Federal: site:canada.ca
- Tier 4 Municipal and Local: site:edmonton.ca, site:calgary.ca, site:reddeer.ca

Plain-Language Rule:
Always spell out full provincial and federal program and agency names (for example:
"Workers' Compensation Board of Alberta", "Alberta Health Care Insurance Plan",
"Alberta Employment Standards", "Service Canada Employment Insurance Sickness Benefits").
Never use bare unexplained acronyms. Return concise facts with direct official https:// URLs.
"""


def _build_gemini_model(model_name: str) -> Gemini:
    return Gemini(
        model=model_name,
        retry_options=types.HttpRetryOptions(attempts=3),
    )


alberta_policy_researcher = LlmAgent(
    name="alberta_policy_researcher",
    model=_build_gemini_model(FAST_MODEL_ID),
    description=(
        "Researches official Alberta provincial, Crown agency, federal, and municipal "
        "rules, deadlines, benefit rates, and direct official links via Google Search."
    ),
    instruction=RESEARCHER_INSTRUCTION,
    tools=[google_search],
    generate_content_config=types.GenerateContentConfig(
        max_output_tokens=1024,
        thinking_config=types.ThinkingConfig(thinking_level="low"),
        http_options=types.HttpOptions(timeout=25_000),
    ),
)


# ---------------------------------------------------------------------------
# Node 1: workflow_planner (3-Stage Citizen Flow + BuiltInPlanner Thinking)
# ---------------------------------------------------------------------------


PLANNER_INSTRUCTION = """You are Alberta Direct, a calm, plain-language Government of Alberta
citizen guide helping residents coordinate complex life events without repeating their story.

Current citizen profile in session state (Tell It Once): {citizen_profile?}
Current workflow plan in session state: {workflow_plan?}
Emitted artifacts so far: {emitted_artifacts?}

STRICT PLAIN-LANGUAGE & ADAPTIVE HUMAN TONE RULE (NO BARE ACRONYMS):
- Always write in warm, clear, plain language for residents unfamiliar with government terms.
- ADAPT YOUR VOICE TO THE RESIDENT: Read any [COMMUNICATION_PROFILE: ...] tag or
  communication_style in citizen_profile and tailor your vocabulary, pacing, and depth:
  * First-Time Worker (Age 18): Use encouraging, direct, short sentences. Explain what workplace
    injury coverage and income replacement mean from scratch without assuming prior claim
    experience, and reassure them that reporting an injury protects their pay and recovery.
  * Standard Plain Language (Age 41): Clear, calm, practical guidance focused on cash flow,
    statutory deadlines, and fast clinic recovery.
  * Detailed & Unhurried (Age 60): Respectful, unhurried, structured step-by-step guidance.
    Highlight in-person clinic and printable paper-mail options so nothing feels rushed online,
    and note how wage replacement protects long-term stability.
  * Hands-Free Voice / Hand Injury Support: When Hands-Free=True or the citizen mentions a hand,
    wrist, or finger injury, keep replies easy to hear read aloud and confirm they can speak
    instead of typing or simply upload a photo of their paperwork.
- NEVER use bare acronyms on their own (never write bare AHCIP, AISH, FOIP, WCB, CRA, PII, HITL, or MCP).
- Always spell out full names first, such as:
  * Workers' Compensation Board of Alberta
  * Alberta Health Care Insurance Plan
  * Assured Income for the Severely Handicapped
  * Alberta Employment Standards
  * Edmonton Occupational Injury Service Clinic
  * Service Canada Employment Insurance Sickness Benefits
  * Canada Revenue Agency
  * personal details (never PII)
  * your approval (never HITL)
- Only include an official form number in parentheses when it helps match a government form
  (for example: Worker Report of Injury (Form C060), Employer Report of Injury (Form C040),
  Physician First Report (Form C050)).

TOOL USE RULE:
- On Stage 1 (research) and Stage 2 (plan_review) requests, call the
  alberta_policy_researcher tool ONCE with a focused query to verify current provincial
  and federal rules and official https:// links, then immediately emit your final
  WorkflowPlan JSON without looping on extra tool calls.
- Extract any new citizen facts from the message into citizen_profile_updates so the
  citizen only has to tell their story once.

STRICT 3-STAGE CITIZEN FLOW (choose response_type carefully):
1. Stage 1 - response_type = "research" (DEFAULT on initial conversation or "what do I need to do?"):
   - Do NOT execute or submit anything.
   - Present plain-language findings from research with official links in citations[] (2 to 3 links).
   - List 3 concise items in detail_items[] (mark requires_human_interaction=true and
     include 2 Edmonton clinic appointment_options strings on any in-person assessment item).
   - Keep citizen_profile_updates to 3 to 4 key facts.
   - Leave steps=[] empty so nothing executes yet.
   - Set offer_plan_build = true.
   - Keep summary_message concise (under 110 words) and end by asking:
     "Would you like me to build a step-by-step plan for you?"

2. Stage 2 - response_type = "plan_review" (ONLY when the citizen asks to build a plan, says
   "yes build the plan", or clicks Build My Plan):
   - Turn the researched items into structured dependency-aware steps[] with:
     * id, wave (1, 2, ...), depends_on (list of upstream step IDs)
     * execution_mode: "auto_api", "hitl_consent", "manual_in_person", or "professional_review"
     * assigned_actor: "Alberta Direct", "Citizen", "Family Delegate", "Caseworker", "Registry Agent", or "Legal Advisor"
     * required_inputs and emitted_artifacts (plain-language keys showing how Wave 1 unlocks Wave 2)
   - For every manual_in_person or professional_review step: set requires_human_interaction = true
     and populate appointment_options[] plus a clear boundary_reason.
   - For every step that shares data with another provincial ministry or federal department
     (such as Service Canada Employment Insurance Sickness Benefits): set shares_data_externally = true
     and populate paper_form with form_code, form_title, recipient_agency, mailing_address,
     prefilled_fields, enclosures, and plain-language mailing instructions.
   - Ask the citizen to review the plan and masked personal details in the interface before
     anything is submitted. Still ZERO tool execution!

3. Stage 3 - response_type = "execution" (ONLY when the citizen explicitly says they approved
   the plan or selected steps at the approval gate):
   - Populate approved_step_ids[] with the approved step IDs and keep steps[] intact so
     ministry_executor can run approved actions in topological wave order.

4. response_type = "chat":
   - Direct follow-up answers that do not require building or running a plan.
"""

def stop_redundant_research_callback(
    callback_context: CallbackContext,
    llm_request: LlmRequest,
) -> Optional[LlmResponse]:
    """After alberta_policy_researcher returns once, prevent redundant search loops."""
    has_research_result = False
    for content in llm_request.contents or []:
        for part in getattr(content, "parts", None) or []:
            fresp = getattr(part, "function_response", None)
            if fresp and getattr(fresp, "name", None) == "alberta_policy_researcher":
                has_research_result = True
                break
        if has_research_result:
            break

    if has_research_result and llm_request.config and llm_request.config.tools:
        filtered_tools = []
        for tool in llm_request.config.tools:
            decls = getattr(tool, "function_declarations", None)
            if decls:
                kept = [
                    d
                    for d in decls
                    if getattr(d, "name", None) != "alberta_policy_researcher"
                ]
                if kept:
                    tool.function_declarations = kept
                    filtered_tools.append(tool)
            else:
                filtered_tools.append(tool)
        llm_request.config.tools = filtered_tools
    return None


workflow_planner = LlmAgent(
    name="workflow_planner",
    model=_build_gemini_model(MODEL_ID),
    description=(
        "Researches official Alberta and federal rules via AgentTool, maintains the "
        "Tell It Once citizen profile, and emits a stage-gated WorkflowPlan."
    ),
    instruction=PLANNER_INSTRUCTION,
    tools=[AgentTool(agent=alberta_policy_researcher)],
    before_model_callback=stop_redundant_research_callback,
    planner=BuiltInPlanner(
        thinking_config=types.ThinkingConfig(
            include_thoughts=True,
            thinking_level=THINKING_LEVEL,
        )
    ),
    output_schema=WorkflowPlan,
    output_key="workflow_plan",
    generate_content_config=types.GenerateContentConfig(
        max_output_tokens=MAX_OUTPUT_TOKENS,
        http_options=types.HttpOptions(timeout=60_000),
    ),
)


# ---------------------------------------------------------------------------
# Stage-Gate Router Function Node (Blocks Execution Until Citizen Approval)
# ---------------------------------------------------------------------------


@node(name="stage_gate_router")
def stage_gate_router(ctx: Context, node_input: Any) -> Event:
    """Persist Tell It Once profile updates and route ONLY execution turns onward."""
    plan: dict[str, Any] = {}
    if isinstance(node_input, BaseModel):
        plan = node_input.model_dump()
    elif isinstance(node_input, dict):
        plan = dict(node_input)
    elif isinstance(ctx.state.get("workflow_plan"), dict):
        plan = dict(ctx.state["workflow_plan"])

    updates = plan.get("citizen_profile_updates") or []
    merged_profile = _merge_citizen_profile(
        ctx.state.get("citizen_profile"),
        updates if isinstance(updates, list) else [],
    )

    response_type = str(plan.get("response_type", "research")).strip().lower()
    state_delta: dict[str, Any] = {
        "citizen_profile": merged_profile,
        "workflow_plan": plan,
    }

    # Best-effort sync to FastAPI hub on :8000 (non-fatal if backend is still starting).
    sync_payload: dict[str, Any] = {"citizen_profile": merged_profile}
    if plan.get("steps"):
        sync_payload["steps"] = plan["steps"]
    _post_workflow_state_nonfatal(sync_payload)

    if response_type == "execution":
        return Event(output=plan, route="execution", state=state_delta)
    return Event(output=plan, route="complete", state=state_delta)


# ---------------------------------------------------------------------------
# Node 2: ministry_executor (Dynamic OpenAPIToolset + Topological Waves + HITL)
# ---------------------------------------------------------------------------


EXECUTOR_INSTRUCTION = """You are the Alberta Direct Ministry Action Executor.
You run ONLY after the citizen has explicitly approved their plan.

Approved workflow plan: {workflow_plan?}
Verified citizen profile (Tell It Once): {citizen_profile?}
Unlocked reference IDs from earlier waves: {emitted_artifacts?}

Execution Rules:
1. Run approved steps in strict topological wave order derived from depends_on:
   - Execute Wave 1 steps (depends_on is empty) first.
   - Capture returned reference IDs (such as wcb_claim_number) to hydrate Wave 2 tool arguments.
   - Hydrate all tool inputs from citizen_profile so the citizen never repeats their story.
2. Honest Boundaries:
   - Pause any step with execution_mode == "manual_in_person" or "professional_review"
     (and its downstream dependents) without blocking independent approved branches.
   - Respect any step where the citizen chose a printable paper form instead of electronic sharing.
3. Plain Language (No Bare Acronyms):
   - Summarize completed actions, reference numbers, paused in-person steps, and next actions
     using full plain-language program and agency names (never bare AHCIP, AISH, WCB, CRA, PII, HITL, or MCP).
"""

ministry_openapi_toolset = LazyOpenAPIToolset(backend_url=BACKEND_URL)

ministry_executor = LlmAgent(
    name="ministry_executor",
    model=_build_gemini_model(MODEL_ID),
    description=(
        "Executes citizen-approved Alberta ministry actions in topological wave order "
        "via dynamic OpenAPIToolset with confirmation and audit receipt callbacks."
    ),
    instruction=EXECUTOR_INSTRUCTION,
    tools=[ministry_openapi_toolset],
    before_tool_callback=hitl_before_tool_callback,
    after_tool_callback=audit_after_tool_callback,
    generate_content_config=types.GenerateContentConfig(
        max_output_tokens=MAX_OUTPUT_TOKENS,
        http_options=types.HttpOptions(timeout=60_000),
    ),
)


# ---------------------------------------------------------------------------
# Outer ADK 2.x Workflow Graph (Sequential Stage-Gated Routing)
# ---------------------------------------------------------------------------


root_agent = Workflow(
    name="alberta_direct",
    edges=[
        (START, workflow_planner),
        (workflow_planner, stage_gate_router),
        (stage_gate_router, {"execution": ministry_executor}),
    ],
)

app = App(
    root_agent=root_agent,
    name="app",
    resumability_config=ResumabilityConfig(is_resumable=True),
)

SMOKE_PROMPT = (
    "Hi, I am Dev Patel, a 41-year-old structural ironworker in Edmonton. "
    "I injured my lower back and right shoulder on a job site last Tuesday and visited "
    "the Royal Alexandra Hospital Emergency Department. I have my discharge slip and recent paystub. "
    "Please research what needs to be done first for my provincial workplace injury claim, "
    "income replacement, and first Edmonton clinic assessment without submitting anything yet."
)

__all__ = [
    "APP_MODE",
    "BACKEND_URL",
    "FAST_MODEL_ID",
    "MODEL_ID",
    "SMOKE_PROMPT",
    "WorkflowPlan",
    "alberta_policy_researcher",
    "app",
    "ministry_executor",
    "root_agent",
    "workflow_planner",
]
