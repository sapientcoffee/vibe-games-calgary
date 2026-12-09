"""Alberta Direct: Workplace Injury Support - Shared FastAPI Backend & Mock Ministry Hub.

Serves shared CITIZEN_STATE on port 8000, exposes 5 OpenAPI-documented transactional
ministry endpoints guarded by API-side consent verification (HTTP 403), runs
deterministic topological wave execution with Tell-It-Once artifact hydration,
and bridges live requests to the Google Agent Development Kit service on port 8082.
"""

from __future__ import annotations

import copy
import json
import os
import re
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Literal
from uuid import uuid4

import httpx
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

BACKEND_DIR = Path(__file__).resolve().parent
REPO_ROOT = BACKEND_DIR.parent
SEED_PATH = BACKEND_DIR / "persona_seed.json"


def _load_dotenv_file(env_path: Path) -> None:
    """Load key=value pairs from a local .env file without overwriting existing env vars."""
    if not env_path.is_file():
        return
    try:
        for raw_line in env_path.read_text(encoding="utf-8").splitlines():
            line = raw_line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, val = line.split("=", 1)
            key = key.strip()
            val = val.strip().strip('"').strip("'")
            if key and key not in os.environ:
                os.environ[key] = val
    except OSError:
        return


_load_dotenv_file(REPO_ROOT / ".env")


def _utc_now() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def _get_model_id() -> str:
    return os.getenv("MODEL_ID", "gemini-4-neon")


def _get_adk_url() -> str:
    return os.getenv("ADK_URL", "http://127.0.0.1:8082").rstrip("/")


def _get_provider() -> str:
    explicit = os.getenv("GEMINI_PROVIDER")
    if explicit:
        return explicit
    if os.getenv("GOOGLE_GENAI_USE_VERTEXAI", "").lower() in ("1", "true", "yes"):
        return "vertex_ai"
    if os.getenv("GOOGLE_CLOUD_PROJECT"):
        return "vertex_ai"
    return "gemini_api"


COMMUNICATION_PRESETS: dict[str, dict[str, Any]] = {
    "young_adult_18": {
        "preset": "young_adult_18",
        "age": 18,
        "label": "First-Time Worker (Age 18)",
        "short_label": "Age 18",
        "audience_summary": "Direct, encouraging, short sentences; explains workplace coverage from scratch.",
        "tone_guidance": (
            "Speak to an 18-year-old first-time worker in warm, straightforward, encouraging "
            "language. Keep sentences short, explain what workplace injury coverage and wage "
            "replacement mean from scratch (do not assume they have ever filed a claim or know "
            "how provincial benefits work), and reassure them that reporting an injury protects "
            "their pay and recovery."
        ),
    },
    "standard_41": {
        "preset": "standard_41",
        "age": 41,
        "label": "Standard Plain Language (Age 41)",
        "short_label": "Age 41",
        "audience_summary": "Clear, calm, action-oriented plain language with no bare acronyms.",
        "tone_guidance": (
            "Speak to a 41-year-old skilled tradesperson in clear, calm, practical plain "
            "language. Focus on protecting household cash flow, deadlines, and fast clinic "
            "recovery with zero bare acronyms."
        ),
    },
    "older_adult_60": {
        "preset": "older_adult_60",
        "age": 60,
        "label": "Detailed & Unhurried (Age 60)",
        "short_label": "Age 60",
        "audience_summary": "Respectful, structured, unhurried steps with paper, phone, and in-person options.",
        "tone_guidance": (
            "Speak to a 60-year-old experienced worker in respectful, unhurried, reassuring "
            "plain language. Lay out each step clearly with no jargon, highlight in-person clinic "
            "and printable paper-mail options so nothing feels rushed online, and note how "
            "wage replacement protects long-term stability."
        ),
    },
}


def _ensure_communication_profile(state: dict[str, Any]) -> dict[str, Any]:
    existing = state.get("communication_profile")
    if isinstance(existing, dict) and existing.get("preset") in COMMUNICATION_PRESETS:
        return existing
    default_profile = {
        **COMMUNICATION_PRESETS["standard_41"],
        "hands_free_mode": False,
    }
    state["communication_profile"] = default_profile
    return default_profile


def _load_seed() -> dict[str, Any]:
    seeded = json.loads(SEED_PATH.read_text(encoding="utf-8"))
    _ensure_communication_profile(seeded)
    return seeded


CITIZEN_STATE: dict[str, Any] = _load_seed()
APPROVED_CONSENT_GRANTS: dict[str, dict[str, Any]] = {}
IDEMPOTENCY_STORE: dict[str, dict[str, Any]] = {}


app = FastAPI(
    title="Alberta Direct: Workplace Injury Support API",
    description=(
        "Shared state hub and transactional ministry endpoints for Alberta Direct: "
        "Workplace Injury Support. Every transactional ministry write route requires "
        "an approved consent_grant_id verified on the server (HTTP 403 otherwise)."
    ),
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:8081",
        "http://127.0.0.1:8081",
        "http://localhost:8082",
        "http://127.0.0.1:8082",
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ---------------------------------------------------------------------------
# Pydantic Models
# ---------------------------------------------------------------------------


class ConsentApproveRequest(BaseModel):
    session_id: str | None = Field(
        default=None, description="Citizen session identifier."
    )
    case_id: str | None = Field(
        default=None, description="Active case identifier to approve or revoke."
    )
    approved: bool = Field(
        ..., description="True to approve the pending plan, False to revoke."
    )


class AppointmentBookRequest(BaseModel):
    session_id: str | None = Field(default=None, description="Citizen session ID.")
    case_id: str | None = Field(default=None, description="Active case ID.")
    step_id: str = Field(
        default="step_ois_clinic_appointment",
        description="Workflow step or detail item identifier requiring an in-person visit.",
    )
    appointment_type: str = Field(
        default="Edmonton Occupational Injury Service Clinic Assessment",
        description="Plain-language appointment type.",
    )
    location: str = Field(
        ..., description="Clinic or office name and Edmonton street address."
    )
    date_time: str = Field(..., description="Selected appointment date and time slot.")
    provider: str | None = Field(
        default="Dr. Hannah Cho & Physiotherapy Team",
        description="Assigned clinician or team.",
    )
    notes: str | None = Field(
        default=None, description="Optional accessibility or recovery notes."
    )


class PaperFormSelectRequest(BaseModel):
    session_id: str | None = Field(default=None, description="Citizen session ID.")
    case_id: str | None = Field(default=None, description="Active case ID.")
    step_id: str = Field(
        default="step_federal_ei_bridge",
        description="Cross-ministry or federal workflow step identifier.",
    )
    delivery_method: Literal["paper_mail"] = Field(
        default="paper_mail",
        description="Delivery preference selected by the citizen.",
    )


class ConflictResolveRequest(BaseModel):
    conflict_id: str = Field(..., description="Identifier of the profile conflict.")
    selected_value: str = Field(
        ..., description="Authoritative value chosen by the citizen."
    )


class ServiceToggleRequest(BaseModel):
    service_id: str = Field(
        ..., description="Identifier of the provincial or federal service."
    )
    action: Literal["connect", "disconnect"] = Field(
        ..., description="Whether to connect or disconnect the service."
    )


class ProactiveTriggerRequest(BaseModel):
    trigger_type: str = Field(
        default="emergency_department_visit",
        description="Upstream event type triggering proactive support.",
    )
    source: str | None = Field(
        default=None,
        description="Plain-language description of the intake source.",
    )
    narrative: str | None = Field(
        default=None,
        description="Optional injury summary captured during intake.",
    )
    persona_id: str | None = Field(
        default=None, description="Optional persona or delegate identifier."
    )


class CommunicationProfileRequest(BaseModel):
    preset: Literal["young_adult_18", "standard_41", "older_adult_60"] = Field(
        default="standard_41",
        description="Age and communication style preset for adapting assistant language.",
    )
    hands_free_mode: bool | None = Field(
        default=None,
        description="Optional toggle for hand-injury hands-free voice dictation and read-aloud.",
    )


class WorkflowRunRequest(BaseModel):
    goal: str | None = Field(default=None, description="Citizen request or question.")
    message: str | None = Field(
        default=None, description="Alias for goal used by chat interfaces."
    )
    intent: Literal["research", "build_plan", "execute", "chat"] | None = Field(
        default=None,
        description="Optional stage hint for the 3-stage citizen conversation flow.",
    )
    stage_hint: Literal["research", "plan_review", "execution", "chat"] | None = Field(
        default=None,
        description="Alias for intent sent by the Citizen Portal.",
    )
    history: list[dict[str, Any]] | None = Field(
        default=None, description="Optional recent conversation turns."
    )
    persona_id: str | None = Field(
        default=None, description="Active persona or delegate identifier."
    )
    acting_as: str | None = Field(
        default=None, description="Alias for persona_id sent by the Citizen Portal."
    )
    communication_preset: Literal["young_adult_18", "standard_41", "older_adult_60"] | None = Field(
        default=None,
        description="Optional age/tone communication preset for this turn.",
    )
    image_note: str | None = Field(
        default=None, description="Optional summary of an uploaded document or photo."
    )
    allow_mock_fallback: bool = Field(
        default=False,
        description="Must remain False in Live Mode so unreachable agent errors are explicit.",
    )


class WorkerReportRequest(BaseModel):
    consent_grant_id: str | None = Field(
        default=None,
        description="Server-issued citizen approval identifier required before submitting.",
    )
    worker_full_name: str = Field(
        default="Dev Patel", description="Full legal name of the injured worker."
    )
    health_care_number_masked: str = Field(
        default="*****-4821",
        description="Masked Alberta Health Care Insurance Plan number.",
    )
    employer_name: str = Field(
        default="Northstar Structural Steel Ltd.",
        description="Legal name of the employer.",
    )
    incident_summary: str = Field(
        default="Injured lower back and right shoulder while securing steel beams on an Edmonton job site.",
        description="Plain-language summary of how and when the workplace injury occurred.",
    )
    idempotency_key: str | None = Field(
        default=None, description="Optional key preventing duplicate claim creation."
    )


class EmployerNoticeRequest(BaseModel):
    consent_grant_id: str | None = Field(
        default=None,
        description="Server-issued citizen approval identifier required before submitting.",
    )
    employer_name: str = Field(
        default="Northstar Structural Steel Ltd.",
        description="Employer receiving the 72-hour Employer Report of Injury prompt.",
    )
    supervisor_contact: str = Field(
        default="Marco Vance (Safety Lead, Northstar Structural Steel Ltd.)",
        description="Site supervisor or safety lead contact.",
    )
    incident_date_location: str = Field(
        default="Last Tuesday, 10:15 AM - Downtown Edmonton Steel Site",
        description="Date, time, and site location of the injury.",
    )
    wcb_claim_number: str | None = Field(
        default=None,
        description="Optional Workers' Compensation Board of Alberta claim number if already issued.",
    )
    idempotency_key: str | None = Field(
        default=None, description="Optional key preventing duplicate employer notices."
    )


class IncomeReplacementRequest(BaseModel):
    consent_grant_id: str | None = Field(
        default=None,
        description="Server-issued citizen approval identifier required before submitting.",
    )
    wcb_claim_number: str = Field(
        ...,
        description="Workers' Compensation Board of Alberta claim number emitted by Wave 1.",
    )
    verified_biweekly_net_earnings: float = Field(
        default=2378.0,
        description="Verified bi-weekly net earnings from the uploaded paystub in Canadian dollars.",
    )
    direct_deposit_masked: str = Field(
        default="Transit ****9 - Account ****7342",
        description="Masked bank routing and account details for direct deposit.",
    )
    idempotency_key: str | None = Field(
        default=None, description="Optional key preventing duplicate payment schedules."
    )


class OisAppointmentRequest(BaseModel):
    consent_grant_id: str | None = Field(
        default=None,
        description="Server-issued citizen approval identifier required before booking.",
    )
    wcb_claim_number: str = Field(
        default="WCB-AB-2026-84721",
        description="Workers' Compensation Board of Alberta claim number for direct clinic billing.",
    )
    clinic_name: str = Field(
        default="Edmonton Central Occupational Injury Service Clinic",
        description="Selected Edmonton Occupational Injury Service clinic name and address.",
    )
    date_time: str = Field(
        default="Tomorrow at 9:30 AM",
        description="Selected in-person assessment date and time.",
    )
    provider: str = Field(
        default="Dr. Hannah Cho & Physiotherapy Team",
        description="Clinician or physiotherapy team assigned to the appointment.",
    )
    idempotency_key: str | None = Field(
        default=None, description="Optional key preventing duplicate clinic bookings."
    )


class FederalEiBridgeRequest(BaseModel):
    consent_grant_id: str | None = Field(
        default=None,
        description="Server-issued citizen approval identifier required before electronic sharing.",
    )
    wcb_claim_number: str = Field(
        ...,
        description="Workers' Compensation Board of Alberta claim number for federal coordination.",
    )
    worker_full_name: str = Field(
        default="Dev Patel", description="Full legal name of the applicant."
    )
    employer_name: str = Field(
        default="Northstar Structural Steel Ltd.",
        description="Employer name for Record of Employment matching.",
    )
    delivery_mode: Literal["electronic", "paper_mail"] = Field(
        default="electronic",
        description="Whether the citizen chose electronic sharing or printable paper mail.",
    )
    idempotency_key: str | None = Field(
        default=None, description="Optional key preventing duplicate federal bridge notices."
    )


# ---------------------------------------------------------------------------
# Internal State & Consent Helpers
# ---------------------------------------------------------------------------


def _verify_consent_grant(consent_grant_id: str | None) -> dict[str, Any]:
    """Enforce API-side citizen approval on every transactional ministry write route."""
    if not consent_grant_id:
        raise HTTPException(
            status_code=403,
            detail=(
                "Citizen approval is required before sending information to a "
                "provincial ministry or federal agency. Provide a valid consent_grant_id."
            ),
        )
    grant = APPROVED_CONSENT_GRANTS.get(consent_grant_id)
    if not grant or not grant.get("approved"):
        raise HTTPException(
            status_code=403,
            detail=(
                "The provided consent_grant_id is not approved or has been revoked. "
                "Request citizen approval through the portal before retrying."
            ),
        )
    return grant


def _issue_consent_grant(session_id: str, case_id: str | None = None) -> str:
    grant_id = f"CONSENT-AB-{uuid4().hex[:8].upper()}"
    APPROVED_CONSENT_GRANTS[grant_id] = {
        "consent_grant_id": grant_id,
        "approved": True,
        "session_id": session_id,
        "case_id": case_id or CITIZEN_STATE.get("active_case_id"),
        "approved_at": _utc_now(),
    }
    return grant_id


def _append_receipt(
    agency: str,
    action: str,
    reference_id: str,
    status: str,
    data_shared: str,
    receipt_id: str | None = None,
) -> dict[str, Any]:
    receipt = {
        "id": receipt_id or f"rcpt-{uuid4().hex[:8]}",
        "timestamp": _utc_now(),
        "agency": agency,
        "action": action,
        "reference_id": reference_id,
        "status": status,
        "data_shared": data_shared,
    }
    existing_ids = {r.get("id") for r in CITIZEN_STATE.get("audit_receipts", [])}
    if receipt["id"] not in existing_ids:
        CITIZEN_STATE.setdefault("audit_receipts", []).append(receipt)
    return receipt


def _profile_field_value(key: str, default: str) -> str:
    fields = CITIZEN_STATE.get("citizen_profile", {}).get("verified_fields", [])
    for item in fields:
        if item.get("key") == key and item.get("masked_value"):
            return str(item["masked_value"])
    return default


def _sync_active_case(case_id: str | None = None) -> None:
    """Keep top-level workflow fields and the active entry in active_cases[] in sync."""
    target_id = case_id or CITIZEN_STATE.get("active_case_id")
    steps = CITIZEN_STATE.get("steps", [])
    completed_count = sum(
        1 for s in steps if s.get("status") in ("completed", "paper_form_ready")
    )
    CITIZEN_STATE.setdefault("metrics", {})
    CITIZEN_STATE["metrics"]["steps_completed"] = completed_count
    CITIZEN_STATE["metrics"]["steps_total"] = len(steps)

    cases = CITIZEN_STATE.get("active_cases", [])
    for case in cases:
        if case.get("id") == target_id:
            case["steps"] = copy.deepcopy(steps)
            case["pending_consent"] = copy.deepcopy(
                CITIZEN_STATE.get("pending_consent", {})
            )
            case["qr_express_pass"] = copy.deepcopy(
                CITIZEN_STATE.get("qr_express_pass", {})
            )
            case["audit_receipts"] = copy.deepcopy(
                CITIZEN_STATE.get("audit_receipts", [])
            )
            case["acting_as"] = CITIZEN_STATE.get("acting_as", "self")
            case["updated_at"] = _utc_now()
            plan_status = CITIZEN_STATE.get("plan_status", "idle")
            if plan_status in ("completed",):
                case["status"] = "completed"
            elif plan_status in ("partially_completed", "in_progress"):
                case["status"] = "in_progress"
            elif plan_status == "revoked":
                case["status"] = "revoked"
            else:
                case["status"] = "awaiting_approval"
            break


def _check_adk_reachable(timeout_seconds: float = 1.5) -> bool:
    adk_url = _get_adk_url()
    try:
        response = httpx.get(f"{adk_url}/list-apps", timeout=timeout_seconds)
        return response.status_code == 200
    except httpx.HTTPError:
        return False


# ---------------------------------------------------------------------------
# 5 Mocked Transactional Ministry Endpoints (OpenAPI-Discoverable + HTTP 403 Guard)
# ---------------------------------------------------------------------------


@app.post(
    "/ministries/wcb/worker-report",
    operation_id="submit_wcb_worker_report",
    tags=["Mocked Provincial & Federal Ministry APIs"],
    summary="Submit Worker Report of Injury (Form C060) to Workers' Compensation Board of Alberta",
)
def submit_wcb_worker_report(payload: WorkerReportRequest) -> dict[str, Any]:
    """Open a workplace injury claim with the Workers' Compensation Board of Alberta.

    Submits the Worker Report of Injury (Form C060) using the citizen's single verified
    incident summary and masked Alberta Health Care Insurance Plan number. Emits an
    official `wcb_claim_number` that unlocks downstream wage replacement, clinic
    direct billing, and optional federal coordination steps. Requires a valid
    `consent_grant_id` approved by the citizen; returns HTTP 403 otherwise.
    """
    _verify_consent_grant(payload.consent_grant_id)
    idem_key = payload.idempotency_key or f"wcb_worker_report:{payload.worker_full_name}"
    if idem_key in IDEMPOTENCY_STORE:
        return IDEMPOTENCY_STORE[idem_key]

    claim_number = "WCB-AB-2026-84721"
    receipt_id = "rcpt-wcb-c060-84721"
    result = {
        "status": "completed",
        "agency": "Workers' Compensation Board of Alberta",
        "form_code": "Form C060 (Worker Report of Injury)",
        "wcb_claim_number": claim_number,
        "receipt_id": receipt_id,
        "emitted_artifacts": {"wcb_claim_number": claim_number},
        "plain_language_summary": (
            f"Opened Workers' Compensation Board of Alberta claim {claim_number} for "
            f"{payload.worker_full_name} using your single verified incident summary."
        ),
        "data_shared": (
            f"Shared incident summary, employer name ({payload.employer_name}), and "
            f"masked Alberta Health Care Insurance Plan number ({payload.health_care_number_masked})."
        ),
    }
    IDEMPOTENCY_STORE[idem_key] = result
    return result


@app.post(
    "/ministries/wcb/employer-notice",
    operation_id="submit_wcb_employer_notice",
    tags=["Mocked Provincial & Federal Ministry APIs"],
    summary="Send 72-Hour Employer Report of Injury (Form C040) Prompt",
)
def submit_wcb_employer_notice(payload: EmployerNoticeRequest) -> dict[str, Any]:
    """Send a structured 72-hour Employer Report of Injury (Form C040) prompt.

    Alerts the employer's designated safety lead with the verified incident date and
    job-site location so the employer fulfills Alberta's statutory 72-hour reporting
    duty without delaying claim adjudication. Emits `employer_notice_id`. Requires a
    valid `consent_grant_id` approved by the citizen; returns HTTP 403 otherwise.
    """
    _verify_consent_grant(payload.consent_grant_id)
    idem_key = payload.idempotency_key or f"wcb_employer_notice:{payload.employer_name}"
    if idem_key in IDEMPOTENCY_STORE:
        return IDEMPOTENCY_STORE[idem_key]

    notice_id = "WCB-EMP-C040-5519"
    receipt_id = "rcpt-wcb-c040-5519"
    result = {
        "status": "completed",
        "agency": "Workers' Compensation Board of Alberta & Employer Safety Lead",
        "form_code": "Form C040 (72-Hour Employer Report of Injury Prompt)",
        "employer_notice_id": notice_id,
        "receipt_id": receipt_id,
        "emitted_artifacts": {"employer_notice_id": notice_id},
        "plain_language_summary": (
            f"Sent structured 72-hour Employer Report of Injury notice ({notice_id}) "
            f"to {payload.supervisor_contact}."
        ),
        "data_shared": (
            f"Shared incident date/location ({payload.incident_date_location}) only; "
            "banking and unrelated medical history were withheld."
        ),
    }
    IDEMPOTENCY_STORE[idem_key] = result
    return result


@app.post(
    "/ministries/wcb/income-replacement",
    operation_id="apply_wcb_income_replacement",
    tags=["Mocked Provincial & Federal Ministry APIs"],
    summary="Activate 90% Net Wage Replacement Direct Deposit with Workers' Compensation Board of Alberta",
)
def apply_wcb_income_replacement(payload: IncomeReplacementRequest) -> dict[str, Any]:
    """Activate 90% net earnings wage replacement direct deposit for an open injury claim.

    Consumes `wcb_claim_number` emitted by Wave 1 along with verified net bi-weekly
    earnings from the citizen's paystub and masked direct deposit routing details.
    Targets first payment within 14 days up to the 2026 annual maximum ($110,900) and
    emits `payout_schedule_id`. Requires an approved `consent_grant_id` (HTTP 403 otherwise).
    """
    _verify_consent_grant(payload.consent_grant_id)
    idem_key = (
        payload.idempotency_key or f"wcb_income_replacement:{payload.wcb_claim_number}"
    )
    if idem_key in IDEMPOTENCY_STORE:
        return IDEMPOTENCY_STORE[idem_key]

    biweekly_benefit = round(payload.verified_biweekly_net_earnings * 0.90, 2)
    schedule_id = "WCB-PAY-2026-90412"
    receipt_id = "rcpt-wcb-pay-90412"
    result = {
        "status": "completed",
        "agency": "Workers' Compensation Board of Alberta",
        "wcb_claim_number": payload.wcb_claim_number,
        "payout_schedule_id": schedule_id,
        "estimated_biweekly_benefit": f"${biweekly_benefit:,.0f}",
        "target_first_payment_days": 14,
        "receipt_id": receipt_id,
        "emitted_artifacts": {"payout_schedule_id": schedule_id},
        "plain_language_summary": (
            f"Activated 90% net wage replacement schedule {schedule_id} "
            f"(estimated ${biweekly_benefit:,.0f} bi-weekly) linked to claim "
            f"{payload.wcb_claim_number}."
        ),
        "data_shared": (
            f"Shared verified net earnings and masked bank account "
            f"({payload.direct_deposit_masked}) exclusively with the Workers' "
            "Compensation Board of Alberta payment team."
        ),
    }
    IDEMPOTENCY_STORE[idem_key] = result
    return result


@app.post(
    "/ministries/health/ois-appointment",
    operation_id="book_ois_clinic_appointment",
    tags=["Mocked Provincial & Federal Ministry APIs"],
    summary="Book In-Person Edmonton Occupational Injury Service Clinic Assessment",
)
def book_ois_clinic_appointment(payload: OisAppointmentRequest) -> dict[str, Any]:
    """Reserve an in-person Edmonton Occupational Injury Service clinic appointment.

    Consumes `wcb_claim_number` to attach direct billing and a QR Reception Pass so the
    injured worker pays nothing at the front desk while the clinic completes the
    48-hour Physician First Report (Form C050). Emits `ois_appointment_id`. Requires an
    approved `consent_grant_id` (HTTP 403 otherwise).
    """
    _verify_consent_grant(payload.consent_grant_id)
    idem_key = (
        payload.idempotency_key
        or f"ois_appt:{payload.wcb_claim_number}:{payload.clinic_name}:{payload.date_time}"
    )
    if idem_key in IDEMPOTENCY_STORE:
        return IDEMPOTENCY_STORE[idem_key]

    appointment_id = f"OIS-EDM-{uuid4().hex[:6].upper()}"
    receipt_id = f"rcpt-ois-{uuid4().hex[:6]}"
    result = {
        "status": "completed",
        "agency": "Edmonton Occupational Injury Service Clinic",
        "wcb_claim_number": payload.wcb_claim_number,
        "ois_appointment_id": appointment_id,
        "clinic_name": payload.clinic_name,
        "date_time": payload.date_time,
        "provider": payload.provider,
        "qr_pass_code": f"AB-{appointment_id}",
        "receipt_id": receipt_id,
        "emitted_artifacts": {"ois_appointment_id": appointment_id},
        "plain_language_summary": (
            f"Confirmed in-person assessment ({appointment_id}) at {payload.clinic_name} "
            f"for {payload.date_time} with direct billing to claim {payload.wcb_claim_number}."
        ),
        "data_shared": (
            "Shared worker name, claim number, and injury area with the Edmonton clinic; "
            "banking and payroll records were withheld."
        ),
    }
    IDEMPOTENCY_STORE[idem_key] = result
    return result


@app.post(
    "/ministries/federal/ei-sickness-bridge",
    operation_id="register_federal_ei_sickness_bridge",
    tags=["Mocked Provincial & Federal Ministry APIs"],
    summary="Prepare Federal Employment Insurance Sickness Benefits Bridge with Service Canada",
)
def register_federal_ei_sickness_bridge(
    payload: FederalEiBridgeRequest,
) -> dict[str, Any]:
    """Prepare backup Employment Insurance Sickness Benefits coordination with Service Canada.

    Crosses from the Province of Alberta to the Government of Canada (Service Canada)
    using `wcb_claim_number`. Supports either explicit electronic coordination or a
    citizen-chosen printable paper form (`delivery_mode='paper_mail'`). Emits
    `ei_bridge_ref`. Requires an approved `consent_grant_id` (HTTP 403 otherwise).
    """
    _verify_consent_grant(payload.consent_grant_id)
    idem_key = (
        payload.idempotency_key
        or f"federal_ei_bridge:{payload.wcb_claim_number}:{payload.delivery_mode}"
    )
    if idem_key in IDEMPOTENCY_STORE:
        return IDEMPOTENCY_STORE[idem_key]

    bridge_ref = "SC-EI-BRIDGE-2026-3104"
    receipt_id = "rcpt-sc-ei-3104"
    if payload.delivery_mode == "paper_mail":
        summary = (
            "Prepared printable Service Canada coordination paper form for you to mail "
            "directly; no data was transmitted electronically."
        )
        shared = "No electronic data transmitted to Service Canada."
    else:
        summary = (
            f"Registered backup Employment Insurance Sickness Benefits coordination notice "
            f"({bridge_ref}) with Service Canada linked to claim {payload.wcb_claim_number}."
        )
        shared = (
            f"Shared applicant name, employer ({payload.employer_name}), and provincial "
            f"claim reference ({payload.wcb_claim_number}) with Service Canada."
        )

    result = {
        "status": "completed" if payload.delivery_mode == "electronic" else "paper_form_ready",
        "agency": "Service Canada (Federal Employment Insurance Sickness Benefits)",
        "ei_bridge_ref": bridge_ref,
        "delivery_mode": payload.delivery_mode,
        "receipt_id": receipt_id,
        "emitted_artifacts": {"ei_bridge_ref": bridge_ref},
        "plain_language_summary": summary,
        "data_shared": shared,
    }
    IDEMPOTENCY_STORE[idem_key] = result
    return result


# ---------------------------------------------------------------------------
# Topological Wave Execution Helper
# ---------------------------------------------------------------------------


def _execute_ministry_step(
    step: dict[str, Any], consent_grant_id: str
) -> dict[str, Any]:
    """Invoke the matching idempotent /ministries/* handler hydrated from profile + artifacts."""
    step_id = step.get("id", "")
    artifacts = CITIZEN_STATE.setdefault("emitted_artifacts", {})
    persona = CITIZEN_STATE.get("persona", {})
    profile = CITIZEN_STATE.get("citizen_profile", {})
    worker_name = persona.get("name", "Dev Patel")
    employer_name = persona.get("employer", "Northstar Structural Steel Ltd.")
    health_care_num = _profile_field_value("health_care_number", "*****-4821")
    incident_loc = _profile_field_value(
        "incident_date_location", "Last Tuesday, 10:15 AM - Downtown Edmonton Steel Site"
    )
    supervisor = _profile_field_value(
        "supervisor_contact", "Marco Vance (Safety Lead, Northstar Structural Steel Ltd.)"
    )
    bank_masked = _profile_field_value(
        "direct_deposit_account", "Transit ****9 - Account ****7342"
    )
    claim_number = artifacts.get("wcb_claim_number", "WCB-AB-2026-84721")

    if step_id == "step_wcb_worker_report" or "worker-report" in step_id or "c060" in step.get("action", "").lower():
        return submit_wcb_worker_report(
            WorkerReportRequest(
                consent_grant_id=consent_grant_id,
                worker_full_name=worker_name,
                health_care_number_masked=health_care_num,
                employer_name=employer_name,
                incident_summary=profile.get(
                    "narrative_summary",
                    "Injured lower back and right shoulder on an Edmonton commercial job site.",
                ),
                idempotency_key=f"wave:{CITIZEN_STATE.get('session_id')}:{step_id}",
            )
        )

    if step_id == "step_wcb_employer_notice" or "employer" in step_id:
        return submit_wcb_employer_notice(
            EmployerNoticeRequest(
                consent_grant_id=consent_grant_id,
                employer_name=employer_name,
                supervisor_contact=supervisor,
                incident_date_location=incident_loc,
                wcb_claim_number=artifacts.get("wcb_claim_number"),
                idempotency_key=f"wave:{CITIZEN_STATE.get('session_id')}:{step_id}",
            )
        )

    if step_id == "step_wcb_income_replacement" or "income" in step_id or "wage" in step_id:
        return apply_wcb_income_replacement(
            IncomeReplacementRequest(
                consent_grant_id=consent_grant_id,
                wcb_claim_number=claim_number,
                verified_biweekly_net_earnings=2378.0,
                direct_deposit_masked=bank_masked,
                idempotency_key=f"wave:{CITIZEN_STATE.get('session_id')}:{step_id}",
            )
        )

    if step_id == "step_ois_clinic_appointment" or "clinic" in step_id or "ois" in step_id:
        appt = step.get("appointment") or {}
        return book_ois_clinic_appointment(
            OisAppointmentRequest(
                consent_grant_id=consent_grant_id,
                wcb_claim_number=claim_number,
                clinic_name=appt.get(
                    "location", "Edmonton Central Occupational Injury Service Clinic"
                ),
                date_time=appt.get("date_time", "Tomorrow at 9:30 AM"),
                provider=appt.get("provider", "Dr. Hannah Cho & Physiotherapy Team"),
                idempotency_key=f"wave:{CITIZEN_STATE.get('session_id')}:{step_id}",
            )
        )

    if step_id == "step_federal_ei_bridge" or "federal" in step_id or "ei" in step_id:
        return register_federal_ei_sickness_bridge(
            FederalEiBridgeRequest(
                consent_grant_id=consent_grant_id,
                wcb_claim_number=claim_number,
                worker_full_name=worker_name,
                employer_name=employer_name,
                delivery_mode="electronic",
                idempotency_key=f"wave:{CITIZEN_STATE.get('session_id')}:{step_id}",
            )
        )

    # Generic fallback for any dynamically generated ADK step
    generic_ref = f"AB-STEP-{uuid4().hex[:6].upper()}"
    return {
        "status": "completed",
        "agency": step.get("agency", "Government of Alberta"),
        "receipt_id": f"rcpt-{uuid4().hex[:6]}",
        "emitted_artifacts": {f"{step_id}_ref": generic_ref},
        "plain_language_summary": f"Completed {step.get('action', step_id)} ({generic_ref}).",
        "data_shared": "Shared only verified fields required for this step.",
    }


def _run_topological_waves(consent_grant_id: str) -> list[dict[str, Any]]:
    """Execute approved steps in deterministic topological waves derived from depends_on."""
    steps = CITIZEN_STATE.get("steps", [])
    ordered_steps = sorted(
        enumerate(steps), key=lambda pair: (pair[1].get("wave", 1), pair[0])
    )
    step_by_id = {s["id"]: s for s in steps if "id" in s}
    artifacts = CITIZEN_STATE.setdefault("emitted_artifacts", {})
    executed_results: list[dict[str, Any]] = []

    paused_statuses = {
        "awaiting_appointment",
        "paused_for_review",
        "waiting_on_dependency",
        "revoked",
        "failed",
    }
    terminal_statuses = {
        "completed",
        "paper_form_ready",
        "awaiting_appointment",
        "paused_for_review",
    }

    max_passes = max(len(steps) + 1, 2)
    for _ in range(max_passes):
        progressed = False
        for _, step in ordered_steps:
            status = step.get("status", "pending")
            if status in terminal_statuses:
                continue

            deps = step.get("depends_on") or []
            dep_statuses = [
                step_by_id[d].get("status", "pending")
                for d in deps
                if d in step_by_id
            ]

            if any(ds in paused_statuses for ds in dep_statuses):
                if status != "waiting_on_dependency":
                    step["status"] = "waiting_on_dependency"
                    progressed = True
                continue

            if any(ds != "completed" for ds in dep_statuses):
                continue

            # All upstream dependencies are satisfied.
            paper_form = step.get("paper_form")
            if isinstance(paper_form, dict) and paper_form.get("chosen_paper_mail"):
                step["status"] = "paper_form_ready"
                progressed = True
                continue

            exec_mode = step.get("execution_mode", "hitl_consent")
            if exec_mode == "professional_review":
                step["status"] = "paused_for_review"
                progressed = True
                continue

            if exec_mode == "manual_in_person" or step.get("requires_human_interaction"):
                if not step.get("appointment"):
                    step["status"] = "awaiting_appointment"
                    progressed = True
                    continue

            # Hydrate and invoke actual idempotent ministry handler.
            result = _execute_ministry_step(step, consent_grant_id)
            emitted = result.get("emitted_artifacts") or {}
            artifacts.update(emitted)

            step["status"] = result.get("status", "completed")
            step["receipt_id"] = result.get("receipt_id")
            executed_results.append(result)

            ref_id = next(iter(emitted.values()), result.get("receipt_id", "CONFIRMED"))
            _append_receipt(
                agency=result.get("agency", step.get("agency", "Government of Alberta")),
                action=result.get("plain_language_summary", step.get("action", "")),
                reference_id=str(ref_id),
                status=step["status"],
                data_shared=result.get(
                    "data_shared", "Shared verified fields with citizen approval."
                ),
                receipt_id=result.get("receipt_id"),
            )
            progressed = True

        if not progressed:
            break

    return executed_results


# ---------------------------------------------------------------------------
# Core Health, State, Reset & Conflict Endpoints
# ---------------------------------------------------------------------------


@app.get("/api/health", tags=["System"])
def api_health() -> dict[str, Any]:
    """Return backend health, active Gemini model metadata, and live ADK reachability."""
    adk_reachable = _check_adk_reachable(timeout_seconds=1.5)
    return {
        "status": "ok",
        "live_ready": True,
        "adk_reachable": adk_reachable,
        "agent_status": "ready" if adk_reachable else "adk_unreachable",
        "provider": _get_provider(),
        "model_id": _get_model_id(),
    }


@app.get("/workflow-state", tags=["Workflow State"])
def get_workflow_state() -> dict[str, Any]:
    """Return the current shared CITIZEN_STATE synchronized across portal and assistant."""
    _sync_active_case()
    return CITIZEN_STATE


@app.post("/workflow-state", tags=["Workflow State"])
def post_workflow_state(payload: dict[str, Any]) -> dict[str, Any]:
    """Merge partial state updates (profile, artifacts, receipts, steps) from ADK callbacks."""
    if not isinstance(payload, dict):
        raise HTTPException(status_code=400, detail="State payload must be a JSON object.")

    if "citizen_profile" in payload and isinstance(payload["citizen_profile"], dict):
        incoming_profile = payload["citizen_profile"]
        target_profile = CITIZEN_STATE.setdefault("citizen_profile", {})
        for key in ("source", "narrative_summary"):
            if incoming_profile.get(key):
                target_profile[key] = incoming_profile[key]
        if isinstance(incoming_profile.get("verified_fields"), list):
            existing_fields = {
                f["key"]: f
                for f in target_profile.get("verified_fields", [])
                if isinstance(f, dict) and "key" in f
            }
            for field_item in incoming_profile["verified_fields"]:
                if isinstance(field_item, dict) and "key" in field_item:
                    existing_fields[field_item["key"]] = field_item
            target_profile["verified_fields"] = list(existing_fields.values())

    if "emitted_artifacts" in payload and isinstance(payload["emitted_artifacts"], dict):
        CITIZEN_STATE.setdefault("emitted_artifacts", {}).update(
            payload["emitted_artifacts"]
        )

    if "audit_receipts" in payload and isinstance(payload["audit_receipts"], list):
        existing_ids = {
            r.get("id") for r in CITIZEN_STATE.get("audit_receipts", []) if isinstance(r, dict)
        }
        for receipt in payload["audit_receipts"]:
            if not isinstance(receipt, dict):
                continue
            rid = receipt.get("id") or f"rcpt-{uuid4().hex[:8]}"
            if rid not in existing_ids:
                receipt_copy = dict(receipt)
                receipt_copy.setdefault("id", rid)
                receipt_copy.setdefault("timestamp", _utc_now())
                CITIZEN_STATE.setdefault("audit_receipts", []).append(receipt_copy)
                existing_ids.add(rid)

    for simple_key in (
        "plan_status",
        "acting_as",
        "active_case_id",
        "steps",
        "pending_consent",
        "thoughts",
        "detail_view",
        "qr_express_pass",
        "appointments",
    ):
        if simple_key in payload and payload[simple_key] is not None:
            CITIZEN_STATE[simple_key] = payload[simple_key]

    if "messages" in payload and isinstance(payload["messages"], list):
        existing_msg_ids = {
            m.get("id") for m in CITIZEN_STATE.get("messages", []) if isinstance(m, dict)
        }
        for msg in payload["messages"]:
            if isinstance(msg, dict) and msg.get("id") not in existing_msg_ids:
                CITIZEN_STATE.setdefault("messages", []).append(msg)

    _sync_active_case()
    return CITIZEN_STATE


@app.post("/conflicts/resolve", tags=["Workflow State"])
def resolve_conflict(payload: ConflictResolveRequest) -> dict[str, Any]:
    """Resolve a data conflict across provincial records using the citizen's choice."""
    matched = None
    for conflict in CITIZEN_STATE.get("conflicts", []):
        if conflict.get("id") == payload.conflict_id:
            conflict["resolved"] = True
            conflict["selected_value"] = payload.selected_value
            matched = conflict
            break

    if not matched:
        raise HTTPException(
            status_code=404,
            detail=f"Conflict '{payload.conflict_id}' was not found.",
        )

    if "employer" in payload.conflict_id.lower():
        clean_employer = payload.selected_value.split("(")[0].strip()
        if clean_employer:
            CITIZEN_STATE.setdefault("persona", {})["employer"] = clean_employer

    _append_receipt(
        agency="Alberta Direct Profile Verification",
        action=f"Resolved '{matched.get('field_label', payload.conflict_id)}' conflict",
        reference_id=f"CONF-{uuid4().hex[:6].upper()}",
        status="verified",
        data_shared=f"Citizen confirmed authoritative value: {payload.selected_value}",
    )
    _sync_active_case()
    return CITIZEN_STATE


@app.post("/delegate/revoke", tags=["Workflow State"])
def revoke_delegate_access() -> dict[str, Any]:
    """Revoke authorized family delegate access scoped to the current injury case."""
    delegate = CITIZEN_STATE.setdefault(
        "delegate_access",
        {
            "delegate_id": "delegate-priya",
            "delegate_name": "Priya Patel",
            "relationship": "Dev's wife (Authorized Family Delegate)",
            "scope_case_id": "case-wcb-2026-001",
            "scope_case_number": "AB-WCB-2026-4189",
            "scope_title": "Edmonton Job-Site Workplace Injury Claim & Income Support",
            "scope_description": (
                "Priya Patel (Dev's wife) has permission to act on Dev's behalf for "
                "dealing with this workplace injury issue only (Case AB-WCB-2026-4189)."
            ),
            "granted_at": "2026-12-02T22:10:00Z",
            "status": "active",
            "revoked_at": None,
        },
    )
    delegate["status"] = "revoked"
    delegate["revoked_at"] = _utc_now()
    if CITIZEN_STATE.get("acting_as") == delegate.get("delegate_id"):
        CITIZEN_STATE["acting_as"] = "self"

    _append_receipt(
        agency="Alberta Direct Account Access Control",
        action=(
            f"Revoked family delegate access for {delegate.get('delegate_name', 'Priya Patel')} "
            f"({delegate.get('relationship', 'Spouse')}) on Case "
            f"{delegate.get('scope_case_number', 'AB-WCB-2026-4189')}"
        ),
        reference_id=f"DEL-REV-{uuid4().hex[:6].upper()}",
        status="revoked",
        data_shared=(
            "Delegate permissions removed immediately; only Dev Patel can view or act on this case."
        ),
    )
    _sync_active_case()
    return CITIZEN_STATE


@app.post("/profile/communication", tags=["Workflow State"])
def update_communication_profile(payload: CommunicationProfileRequest) -> dict[str, Any]:
    """Update the citizen's adaptive communication profile (age/tone) and hands-free voice mode."""
    current = _ensure_communication_profile(CITIZEN_STATE)
    base = COMMUNICATION_PRESETS[payload.preset]
    hands_free = (
        payload.hands_free_mode
        if payload.hands_free_mode is not None
        else bool(current.get("hands_free_mode", False))
    )
    updated = {
        **base,
        "hands_free_mode": hands_free,
    }
    CITIZEN_STATE["communication_profile"] = updated
    CITIZEN_STATE.setdefault("citizen_profile", {})["communication_style"] = updated["label"]
    CITIZEN_STATE.setdefault("citizen_profile", {})["communication_guidance"] = updated["tone_guidance"]
    CITIZEN_STATE.setdefault("persona", {})["age"] = updated["age"]

    _append_receipt(
        agency="Alberta Direct Accessibility & Language Preferences",
        action=(
            f"Updated communication style to '{updated['label']}'"
            + (" with Hands-Free Voice Mode enabled" if hands_free else "")
        ),
        reference_id=f"PREF-{uuid4().hex[:6].upper()}",
        status="verified",
        data_shared="Stored only in your session preferences to adapt assistant explanations.",
    )
    _sync_active_case()
    return CITIZEN_STATE


@app.post("/services/toggle", tags=["Workflow State"])
def toggle_connected_service(payload: ServiceToggleRequest) -> dict[str, Any]:
    """Connect or disconnect a provincial or federal ministry service for the citizen account."""
    services = CITIZEN_STATE.get("connected_services", [])
    target = None
    for svc in services:
        if svc.get("id") == payload.service_id:
            target = svc
            break

    if target is None:
        raise HTTPException(
            status_code=404,
            detail=f"Service '{payload.service_id}' was not found in your account directory.",
        )

    if not target.get("can_toggle", True) or target.get("status") == "manual_only":
        raise HTTPException(
            status_code=400,
            detail=(
                f"{target.get('service_name', 'This service')} requires a manual or in-person "
                "visit and cannot be connected electronically."
            ),
        )

    now = _utc_now()
    if payload.action == "connect":
        target["status"] = "connected"
        target["connected_at"] = now
        action_text = f"Connected account to {target['ministry']} - {target['service_name']}"
        receipt_status = "connected"
        data_note = f"Authorized scope: {target.get('data_scope', 'Verified profile fields only.')}"
    else:
        target["status"] = "available"
        target["connected_at"] = None
        action_text = f"Disconnected account from {target['ministry']} - {target['service_name']}"
        receipt_status = "revoked"
        data_note = "Connection revoked immediately; no further data will be shared with this service."

    _append_receipt(
        agency=target["ministry"],
        action=action_text,
        reference_id=f"SVC-{uuid4().hex[:6].upper()}",
        status=receipt_status,
        data_shared=data_note,
    )
    _sync_active_case()
    return CITIZEN_STATE


@app.post("/reset", tags=["Workflow State"])
def reset_state() -> dict[str, Any]:
    """Restore Scenario #1 seed state cleanly for demo resets (Alt+R)."""
    global CITIZEN_STATE
    CITIZEN_STATE = _load_seed()
    APPROVED_CONSENT_GRANTS.clear()
    IDEMPOTENCY_STORE.clear()
    return CITIZEN_STATE


# ---------------------------------------------------------------------------
# Proactive Trigger, Consent Approval, Appointments & Paper Form Endpoints
# ---------------------------------------------------------------------------


@app.post("/webhook/proactive-trigger", tags=["Workflow Actions"])
def proactive_trigger(payload: ProactiveTriggerRequest | None = None) -> dict[str, Any]:
    """Simulate an upstream proactive life event populating citizen_profile for review."""
    req = payload or ProactiveTriggerRequest()
    if req.persona_id:
        CITIZEN_STATE["acting_as"] = req.persona_id

    profile = CITIZEN_STATE.setdefault("citizen_profile", {})
    if req.source:
        profile["source"] = req.source
    if req.narrative:
        profile["narrative_summary"] = req.narrative

    CITIZEN_STATE["plan_status"] = "awaiting_review"
    CITIZEN_STATE.setdefault("pending_consent", {})["required"] = True
    CITIZEN_STATE.setdefault("proactive_next_step", {})["visible"] = True

    CITIZEN_STATE.setdefault("messages", []).append(
        {
            "id": f"msg-proactive-{uuid4().hex[:6]}",
            "role": "assistant",
            "response_type": "plan_review",
            "timestamp": _utc_now(),
            "content": (
                "Your Royal Alexandra Hospital Emergency Department visit logged against "
                "your Alberta Health Care Insurance Plan coverage is now linked with your "
                "voice note, discharge slip, and paystub. I have prepared your 5-step "
                "Workplace Injury Support plan for your review. Nothing has been submitted "
                "yet - check your masked details, pick an Edmonton clinic time, or choose "
                "a printable paper form for Service Canada before approving."
            ),
            "citations": [
                {
                    "label": "Workers' Compensation Board of Alberta - Report an Injury",
                    "url": "https://www.wcb.ab.ca/claims/report-an-injury/for-workers.html",
                },
                {
                    "label": "Alberta Employment Standards - Long-Term Illness and Injury Leave",
                    "url": "https://www.alberta.ca/long-term-illness-injury-leave",
                },
            ],
            "offer_plan_build": False,
        }
    )

    _append_receipt(
        agency="Alberta Health Care Insurance Plan & Alberta Direct Intake",
        action=(
            "Received proactive Emergency Department workplace injury notice and "
            "prepared reviewable claim plan"
        ),
        reference_id=f"TRIG-{uuid4().hex[:6].upper()}",
        status="awaiting_review",
        data_shared="Held in your verified profile pending your approval; zero ministry writes sent.",
    )
    _sync_active_case()
    return CITIZEN_STATE


@app.post("/consent/approve", tags=["Workflow Actions"])
def approve_consent(payload: ConsentApproveRequest) -> dict[str, Any]:
    """Approve or revoke pending citizen consent and execute unlocked topological waves."""
    session_id = payload.session_id or CITIZEN_STATE.get(
        "session_id", "alberta-direct-dev-2026-001"
    )
    case_id = payload.case_id or CITIZEN_STATE.get("active_case_id")

    if not payload.approved:
        CITIZEN_STATE.setdefault("pending_consent", {})["required"] = False
        CITIZEN_STATE["plan_status"] = "revoked"
        for step in CITIZEN_STATE.get("steps", []):
            if step.get("status") in ("awaiting_approval", "pending"):
                step["status"] = "revoked"
        _append_receipt(
            agency="Alberta Direct Consent Guard",
            action="Citizen declined or revoked approval; no ministry submissions were sent",
            reference_id=f"REVOKE-{uuid4().hex[:6].upper()}",
            status="revoked",
            data_shared="No personal details were transmitted.",
        )
        _sync_active_case(case_id)
        return CITIZEN_STATE

    consent_grant_id = _issue_consent_grant(session_id=session_id, case_id=case_id)
    CITIZEN_STATE.setdefault("emitted_artifacts", {})[
        "consent_grant_id"
    ] = consent_grant_id

    _run_topological_waves(consent_grant_id=consent_grant_id)

    CITIZEN_STATE.setdefault("pending_consent", {})["required"] = False
    statuses = [s.get("status") for s in CITIZEN_STATE.get("steps", [])]
    if statuses and all(s in ("completed", "paper_form_ready") for s in statuses):
        CITIZEN_STATE["plan_status"] = "completed"
    elif any(s in ("awaiting_appointment", "paused_for_review") for s in statuses):
        CITIZEN_STATE["plan_status"] = "partially_completed"
    else:
        CITIZEN_STATE["plan_status"] = "completed"

    claim_num = CITIZEN_STATE.get("emitted_artifacts", {}).get(
        "wcb_claim_number", "WCB-AB-2026-84721"
    )
    CITIZEN_STATE.setdefault("messages", []).append(
        {
            "id": f"msg-exec-{uuid4().hex[:6]}",
            "role": "assistant",
            "response_type": "execution",
            "timestamp": _utc_now(),
            "content": (
                f"Your approved steps have been completed. Your Workers' Compensation "
                f"Board of Alberta claim ({claim_num}) is open, the 72-hour employer "
                "notice has been sent, and your 90% net wage replacement schedule is active. "
                "Next, choose an Edmonton Occupational Injury Service clinic appointment "
                "time for your in-person assessment."
            ),
            "citations": [
                {
                    "label": "Workers' Compensation Board of Alberta - Benefits and Payments",
                    "url": "https://www.wcb.ab.ca/claims/the-claims-process/benefits-and-payments.html",
                }
            ],
            "offer_plan_build": False,
        }
    )

    _sync_active_case(case_id)
    return CITIZEN_STATE


@app.post("/appointments/book", tags=["Workflow Actions"])
def book_appointment(payload: AppointmentBookRequest) -> dict[str, Any]:
    """Book an in-person Edmonton clinic appointment and update QR Reception Pass."""
    session_id = payload.session_id or CITIZEN_STATE.get(
        "session_id", "alberta-direct-dev-2026-001"
    )
    case_id = payload.case_id or CITIZEN_STATE.get("active_case_id")
    consent_grant_id = CITIZEN_STATE.get("emitted_artifacts", {}).get(
        "consent_grant_id"
    ) or _issue_consent_grant(session_id=session_id, case_id=case_id)

    claim_number = CITIZEN_STATE.get("emitted_artifacts", {}).get(
        "wcb_claim_number", "WCB-AB-2026-84721"
    )
    ministry_result = book_ois_clinic_appointment(
        OisAppointmentRequest(
            consent_grant_id=consent_grant_id,
            wcb_claim_number=claim_number,
            clinic_name=payload.location,
            date_time=payload.date_time,
            provider=payload.provider or "Dr. Hannah Cho & Physiotherapy Team",
            idempotency_key=f"book:{session_id}:{payload.step_id}:{payload.location}:{payload.date_time}",
        )
    )

    confirmation_code = ministry_result["ois_appointment_id"]
    appointment_record = {
        "confirmation_code": confirmation_code,
        "step_id": payload.step_id,
        "appointment_type": payload.appointment_type,
        "location": payload.location,
        "date_time": payload.date_time,
        "provider": payload.provider or "Dr. Hannah Cho & Physiotherapy Team",
        "notes": payload.notes or "",
        "status": "confirmed",
        "booked_at": _utc_now(),
    }

    CITIZEN_STATE.setdefault("emitted_artifacts", {}).update(
        ministry_result.get("emitted_artifacts", {})
    )

    for step in CITIZEN_STATE.get("steps", []):
        if step.get("id") == payload.step_id or step.get("requires_human_interaction"):
            step["appointment"] = appointment_record
            step["status"] = "completed"
            step["receipt_id"] = ministry_result["receipt_id"]
            if step.get("id") == payload.step_id:
                break

    for item in CITIZEN_STATE.get("detail_view", {}).get("items", []):
        if item.get("id") == payload.step_id or item.get("requires_human_interaction"):
            item["appointment"] = appointment_record

    CITIZEN_STATE.setdefault("appointments", []).append(appointment_record)
    CITIZEN_STATE["qr_express_pass"] = {
        "enabled": True,
        "pass_code": ministry_result["qr_pass_code"],
        "clinic_name": f"{payload.location} ({payload.date_time})",
        "registry_checklist": [
            "Photo identification (Alberta driver's licence or identification card)",
            "Emergency Department discharge slip",
            (
                f"Show QR Reception Pass {ministry_result['qr_pass_code']} at the front "
                "desk for direct billing to the Workers' Compensation Board of Alberta"
            ),
        ],
    }

    _append_receipt(
        agency="Edmonton Occupational Injury Service Clinic",
        action=ministry_result["plain_language_summary"],
        reference_id=confirmation_code,
        status="completed",
        data_shared=ministry_result["data_shared"],
        receipt_id=ministry_result["receipt_id"],
    )

    statuses = [s.get("status") for s in CITIZEN_STATE.get("steps", [])]
    if statuses and all(s in ("completed", "paper_form_ready") for s in statuses):
        CITIZEN_STATE["plan_status"] = "completed"

    _sync_active_case(case_id)
    return CITIZEN_STATE


@app.post("/paper-form/select", tags=["Workflow Actions"])
def select_paper_form(payload: PaperFormSelectRequest) -> dict[str, Any]:
    """Record citizen preference to print and mail a pre-populated paper form."""
    case_id = payload.case_id or CITIZEN_STATE.get("active_case_id")
    matched_step = None
    for step in CITIZEN_STATE.get("steps", []):
        if step.get("id") == payload.step_id or (
            step.get("shares_data_externally") and step.get("paper_form")
        ):
            matched_step = step
            if step.get("id") == payload.step_id:
                break

    if not matched_step:
        raise HTTPException(
            status_code=404,
            detail=f"Workflow step '{payload.step_id}' was not found.",
        )

    if not isinstance(matched_step.get("paper_form"), dict):
        matched_step["paper_form"] = {
            "form_code": "SC-INS-5140-BRIDGE",
            "form_title": "Employment Insurance Sickness Benefits - Workers' Compensation Coordination Form",
            "recipient_agency": "Service Canada - Western Canada and Territories Processing Centre",
            "mailing_address": "Service Canada, PO Box 245, Edmonton, AB T5J 2J1",
            "prefilled_fields": [],
            "enclosures": [],
            "instructions": "Print, sign, and mail directly to Service Canada.",
        }

    matched_step["paper_form"]["chosen_paper_mail"] = True
    matched_step["electronic_transmission_disabled"] = True
    matched_step["status"] = "paper_form_ready"
    receipt_id = f"rcpt-paper-{uuid4().hex[:6]}"
    matched_step["receipt_id"] = receipt_id

    _append_receipt(
        agency=matched_step.get(
            "agency", "Service Canada (Federal Employment Insurance Sickness Benefits)"
        ),
        action=(
            "Citizen selected printable paper form to mail directly; "
            "no data transmitted electronically"
        ),
        reference_id=matched_step["paper_form"].get("form_code", "SC-INS-5140-BRIDGE"),
        status="paper_form_ready",
        data_shared="No personal details were sent electronically to another government.",
        receipt_id=receipt_id,
    )

    statuses = [s.get("status") for s in CITIZEN_STATE.get("steps", [])]
    if statuses and all(s in ("completed", "paper_form_ready") for s in statuses):
        CITIZEN_STATE["plan_status"] = "completed"

    _sync_active_case(case_id)
    return CITIZEN_STATE


# ---------------------------------------------------------------------------
# Live ADK 2.x Bridge (/workflow/run, /chat) & Multipart Document Upload
# ---------------------------------------------------------------------------


def _infer_intent(text: str, explicit_intent: str | None) -> str:
    if explicit_intent:
        return explicit_intent
    lowered = text.lower()
    if any(
        phrase in lowered
        for phrase in (
            "build my plan",
            "build the plan",
            "build a plan",
            "create a plan",
            "make a plan",
            "review & start",
            "step-by-step plan",
            "yes, build",
        )
    ):
        return "build_plan"
    if any(
        phrase in lowered
        for phrase in (
            "injured",
            "hurt",
            "what needs to be done",
            "what do i need",
            "start my claim",
            "workplace injury",
            "job site",
        )
    ):
        return "research"
    return "chat"


def _extract_adk_reply(events: Any) -> dict[str, Any]:
    """Parse ADK /run event list into plain-language text, thoughts, and state deltas."""
    texts: list[str] = []
    thoughts: list[str] = []
    state_delta: dict[str, Any] = {}

    if not isinstance(events, list):
        return {"text": str(events), "thoughts": [], "state_delta": {}}

    for event in events:
        if not isinstance(event, dict):
            continue
        actions = event.get("actions") or {}
        if isinstance(actions, dict):
            delta = actions.get("state_delta") or actions.get("stateDelta") or {}
            if isinstance(delta, dict):
                state_delta.update(delta)

        content = event.get("content") or {}
        parts = content.get("parts") if isinstance(content, dict) else []
        if not isinstance(parts, list):
            continue
        for part in parts:
            if not isinstance(part, dict):
                continue
            part_text = part.get("text")
            if not part_text:
                continue
            if part.get("thought"):
                thoughts.append(str(part_text).strip())
            else:
                texts.append(str(part_text).strip())

    final_text = texts[-1] if texts else ""
    parsed_json: dict[str, Any] | None = None
    if final_text:
        cleaned = re.sub(r"^```(?:json)?\s*|\s*```$", "", final_text.strip())
        if cleaned.startswith("{") and cleaned.endswith("}"):
            try:
                candidate = json.loads(cleaned)
                if isinstance(candidate, dict):
                    parsed_json = candidate
            except json.JSONDecodeError:
                parsed_json = None

    return {
        "text": final_text,
        "thoughts": thoughts,
        "state_delta": state_delta,
        "parsed_json": parsed_json,
    }


async def _invoke_live_adk(
    prompt: str,
    intent: str,
    persona_id: str,
    image_note: str | None = None,
) -> dict[str, Any]:
    adk_url = _get_adk_url()
    session_id = CITIZEN_STATE.get("session_id", "alberta-direct-dev-2026-001")
    user_id = persona_id or "dev-patel"

    async with httpx.AsyncClient(timeout=45.0) as client:
        apps_resp = await client.get(f"{adk_url}/list-apps", timeout=5.0)
        apps_resp.raise_for_status()
        apps_data = apps_resp.json()
        app_name = (
            apps_data[0]
            if isinstance(apps_data, list) and apps_data
            else "alberta_direct"
        )

        # Ensure session exists (400/409 means session already exists and is safe to reuse).
        session_url = (
            f"{adk_url}/apps/{app_name}/users/{user_id}/sessions/{session_id}"
        )
        sess_resp = await client.post(
            session_url,
            json={
                "citizen_profile": CITIZEN_STATE.get("citizen_profile", {}),
                "emitted_artifacts": CITIZEN_STATE.get("emitted_artifacts", {}),
                "plan_status": CITIZEN_STATE.get("plan_status", "idle"),
            },
            timeout=10.0,
        )
        if sess_resp.status_code >= 500:
            sess_resp.raise_for_status()

        comm_profile = _ensure_communication_profile(CITIZEN_STATE)
        stage_hint = (
            f"[STAGE_INTENT={intent}] [PLAN_STATUS={CITIZEN_STATE.get('plan_status', 'idle')}]"
        )
        tone_hint = (
            f"[COMMUNICATION_PROFILE: {comm_profile['label']} | Age {comm_profile['age']} | "
            f"Hands-Free={comm_profile.get('hands_free_mode', False)} | "
            f"Guidance: {comm_profile['tone_guidance']}]"
        )
        full_prompt = f"{stage_hint}\n{tone_hint}\nCitizen request: {prompt}"
        if image_note:
            full_prompt += f"\nAttached document note: {image_note}"

        run_resp = await client.post(
            f"{adk_url}/run",
            json={
                "app_name": app_name,
                "user_id": user_id,
                "session_id": session_id,
                "new_message": {
                    "role": "user",
                    "parts": [{"text": full_prompt}],
                },
            },
            timeout=45.0,
        )
        run_resp.raise_for_status()
        return _extract_adk_reply(run_resp.json())


@app.post("/workflow/run", tags=["Agent Workflow"])
@app.post("/chat", tags=["Agent Workflow"])
async def run_workflow(payload: WorkflowRunRequest) -> Any:
    """Send a citizen turn to the live ADK 2.x workflow preserving the 3-stage flow.

    Never silently fakes agent success in Live Mode: if ADK on :8082 is unreachable
    and allow_mock_fallback is False, returns HTTP 503 with execution_mode='adk_error'.
    """
    user_text = (payload.goal or payload.message or "").strip()
    if not user_text:
        raise HTTPException(
            status_code=400, detail="Please enter a message or goal for the assistant."
        )

    effective_persona = payload.persona_id or payload.acting_as
    if effective_persona:
        CITIZEN_STATE["acting_as"] = effective_persona
    if payload.communication_preset and payload.communication_preset in COMMUNICATION_PRESETS:
        current = _ensure_communication_profile(CITIZEN_STATE)
        CITIZEN_STATE["communication_profile"] = {
            **COMMUNICATION_PRESETS[payload.communication_preset],
            "hands_free_mode": bool(current.get("hands_free_mode", False)),
        }
        CITIZEN_STATE.setdefault("citizen_profile", {})["communication_style"] = (
            CITIZEN_STATE["communication_profile"]["label"]
        )
        CITIZEN_STATE.setdefault("citizen_profile", {})["communication_guidance"] = (
            CITIZEN_STATE["communication_profile"]["tone_guidance"]
        )

    mapped_intent = payload.intent
    if mapped_intent is None and payload.stage_hint:
        stage_map = {
            "research": "research",
            "plan_review": "build_plan",
            "execution": "execute",
            "chat": "chat",
        }
        mapped_intent = stage_map.get(payload.stage_hint)  # type: ignore[assignment]

    intent = _infer_intent(user_text, mapped_intent)
    CITIZEN_STATE.setdefault("messages", []).append(
        {
            "id": f"msg-user-{uuid4().hex[:6]}",
            "role": "user",
            "response_type": "chat",
            "timestamp": _utc_now(),
            "content": user_text,
            "citations": [],
            "offer_plan_build": False,
        }
    )

    adk_url = _get_adk_url()
    try:
        adk_output = await _invoke_live_adk(
            prompt=user_text,
            intent=intent,
            persona_id=payload.persona_id or CITIZEN_STATE.get("acting_as", "self"),
            image_note=payload.image_note,
        )
    except Exception as exc:
        if not payload.allow_mock_fallback:
            return JSONResponse(
                status_code=503,
                content={
                    "error": (
                        "The live Alberta Direct agent service is currently unreachable. "
                        "Switch to Demo Mode or start the agent service on port 8082."
                    ),
                    "execution_mode": "adk_error",
                    "adk_url": adk_url,
                    "detail": str(exc),
                },
            )

        # Explicit mock fallback only when caller sets allow_mock_fallback=True.
        replies = CITIZEN_STATE.get("demo_chat_replies", [])
        target_type = "plan_review" if intent == "build_plan" else intent
        fallback = next(
            (r for r in replies if r.get("response_type") == target_type),
            replies[0] if replies else None,
        )
        if fallback:
            if target_type == "plan_review":
                CITIZEN_STATE["plan_status"] = "awaiting_review"
                CITIZEN_STATE.setdefault("pending_consent", {})["required"] = True
            elif target_type == "research":
                CITIZEN_STATE["plan_status"] = "researching"
            CITIZEN_STATE["messages"].append(
                {
                    "id": f"msg-fallback-{uuid4().hex[:6]}",
                    "role": "assistant",
                    "response_type": fallback.get("response_type", "chat"),
                    "timestamp": _utc_now(),
                    "content": fallback.get("content", ""),
                    "citations": fallback.get("citations", []),
                    "offer_plan_build": fallback.get("offer_plan_build", False),
                }
            )
            if fallback.get("thoughts"):
                CITIZEN_STATE["thoughts"] = fallback["thoughts"]
        _sync_active_case()
        return {**CITIZEN_STATE, "execution_mode": "mock_fallback"}

    parsed = adk_output.get("parsed_json") or {}
    state_delta = adk_output.get("state_delta") or {}

    response_type = (
        parsed.get("response_type")
        or state_delta.get("response_type")
        or ("plan_review" if intent == "build_plan" else intent)
    )
    if response_type not in ("research", "plan_review", "execution", "chat"):
        response_type = "chat"

    assistant_text = (
        parsed.get("content")
        or parsed.get("message")
        or parsed.get("summary")
        or adk_output.get("text")
        or "I reviewed your request and updated your Alberta Direct workspace."
    )
    citations = parsed.get("citations") or state_delta.get("citations") or []
    offer_plan_build = bool(
        parsed.get("offer_plan_build", response_type == "research")
    )

    if adk_output.get("thoughts"):
        CITIZEN_STATE["thoughts"] = adk_output["thoughts"]
    elif parsed.get("thoughts"):
        CITIZEN_STATE["thoughts"] = parsed["thoughts"]

    if isinstance(state_delta.get("citizen_profile"), dict):
        post_workflow_state({"citizen_profile": state_delta["citizen_profile"]})
    if isinstance(state_delta.get("emitted_artifacts"), dict):
        CITIZEN_STATE.setdefault("emitted_artifacts", {}).update(
            state_delta["emitted_artifacts"]
        )

    if response_type == "research":
        CITIZEN_STATE["plan_status"] = "researching"
    elif response_type == "plan_review":
        CITIZEN_STATE["plan_status"] = "awaiting_review"
        CITIZEN_STATE.setdefault("pending_consent", {})["required"] = True
        incoming_steps = parsed.get("steps") or state_delta.get("steps")
        if isinstance(incoming_steps, list) and incoming_steps:
            CITIZEN_STATE["steps"] = incoming_steps
    elif response_type == "execution":
        CITIZEN_STATE["plan_status"] = state_delta.get(
            "plan_status", CITIZEN_STATE.get("plan_status", "in_progress")
        )

    CITIZEN_STATE["messages"].append(
        {
            "id": f"msg-adk-{uuid4().hex[:6]}",
            "role": "assistant",
            "response_type": response_type,
            "timestamp": _utc_now(),
            "content": assistant_text,
            "citations": citations,
            "offer_plan_build": offer_plan_build,
        }
    )

    _sync_active_case()
    return {**CITIZEN_STATE, "execution_mode": "live_adk"}


def _extract_document_with_gemini(
    raw_bytes: bytes,
    filename: str,
    content_type: str,
    document_type: str,
    notes: str,
    comm_profile: dict[str, Any],
) -> tuple[str, dict[str, Any]]:
    """Run live Gemini multimodal extraction on uploaded images, PDFs, or text paperwork."""
    mime = (content_type or "application/octet-stream").lower().split(";")[0].strip()
    is_supported_binary = mime.startswith("image/") or mime == "application/pdf"
    is_text = mime.startswith("text/") or filename.lower().endswith((".txt", ".md", ".csv", ".json"))

    if not raw_bytes or (not is_supported_binary and not is_text):
        return "metadata_fallback", {}

    try:
        from google import genai
        from google.genai import types
    except Exception:
        return "metadata_fallback", {}

    model_id = os.getenv("FAST_MODEL_ID") or _get_model_id()
    if model_id.lower().startswith(("gemini-4", "gemini-3")):
        os.environ.setdefault("GOOGLE_CLOUD_LOCATION", "global")

    prompt = (
        "You are reading paperwork uploaded by an injured Alberta resident (such as an Emergency "
        "Department discharge slip, physician note, hand-injury assessment, or paystub). "
        "Extract ONLY facts actually visible in the document and return strict JSON with keys: "
        "document_label (string), injury_summary (string), facility_or_issuer (string), "
        "date_noted (string), employer_or_earnings (string), and plain_language_summary (string, "
        "2 concise sentences with zero bare acronyms). "
        f"Adapt plain_language_summary to this resident style: {comm_profile.get('tone_guidance', '')} "
        f"Filename: {filename}. Document type hint: {document_type}. Citizen note: {notes or 'none'}."
    )

    try:
        client = genai.Client(http_options=types.HttpOptions(timeout=12_000))
        parts: list[Any] = [prompt]
        if is_supported_binary:
            parts.append(types.Part.from_bytes(data=raw_bytes, mime_type=mime))
        else:
            text_excerpt = raw_bytes.decode("utf-8", errors="replace")[:6000]
            parts.append(f"Document text:\n{text_excerpt}")

        resp = client.models.generate_content(
            model=model_id,
            contents=parts,
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                temperature=0.1,
                max_output_tokens=600,
            ),
        )
        raw_text = (getattr(resp, "text", None) or "").strip()
        if not raw_text:
            return "metadata_fallback", {}
        parsed = json.loads(raw_text)
        if isinstance(parsed, dict):
            return "gemini_vision", parsed
    except Exception:
        return "metadata_fallback", {}
    return "metadata_fallback", {}


@app.post("/workflow/upload", tags=["Agent Workflow"])
async def upload_document(
    file: UploadFile = File(...),
    document_type: str = Form("discharge_slip"),
    notes: str = Form(""),
) -> dict[str, Any]:
    """Accept real multipart FormData uploads, run Gemini multimodal extraction, and sync profile."""
    raw_bytes = await file.read()
    size_bytes = len(raw_bytes)
    filename = file.filename or "uploaded-document"
    content_type = file.content_type or "application/octet-stream"
    upload_ref = f"DOC-AB-{uuid4().hex[:6].upper()}"
    comm_profile = _ensure_communication_profile(CITIZEN_STATE)

    extraction_mode, extracted = _extract_document_with_gemini(
        raw_bytes=raw_bytes,
        filename=filename,
        content_type=content_type,
        document_type=document_type,
        notes=notes,
        comm_profile=comm_profile,
    )

    CITIZEN_STATE.setdefault("emitted_artifacts", {})[
        f"upload_{document_type}"
    ] = upload_ref
    profile = CITIZEN_STATE.setdefault("citizen_profile", {})
    profile["source"] = (
        f"{profile.get('source', 'Citizen intake')} + Uploaded {filename} ({size_bytes} bytes)"
    )

    verified_fields = profile.setdefault("verified_fields", [])
    if extracted:
        summary_val = str(
            extracted.get("injury_summary")
            or extracted.get("employer_or_earnings")
            or extracted.get("document_label")
            or filename
        ).strip()
        if summary_val:
            field_key = f"uploaded_{document_type}"
            new_field = {
                "key": field_key,
                "label": f"Extracted from {filename}",
                "masked_value": summary_val[:120],
                "verified": True,
                "shared_with": ["Workers' Compensation Board of Alberta (pending approval)"],
            }
            existing_idx = next(
                (i for i, f in enumerate(verified_fields) if f.get("key") == field_key),
                None,
            )
            if existing_idx is not None:
                verified_fields[existing_idx] = new_field
            else:
                verified_fields.append(new_field)
        if extracted.get("injury_summary"):
            profile["narrative_summary"] = (
                f"{profile.get('narrative_summary', '').strip()} "
                f"Uploaded paperwork ({filename}): {extracted['injury_summary']}"
            ).strip()

    assistant_reply = str(extracted.get("plain_language_summary") or "").strip()
    if not assistant_reply:
        assistant_reply = (
            f"I received '{filename}' (Reference {upload_ref}) and saved it to your verified "
            "profile so you do not have to re-type those details. Nothing has been shared with "
            "any government agency yet."
        )
    else:
        assistant_reply = (
            f"I read '{filename}' (Reference {upload_ref}) using live document vision: "
            f"{assistant_reply} Nothing has been shared with any agency yet."
        )

    now = _utc_now()
    CITIZEN_STATE.setdefault("messages", []).extend(
        [
            {
                "id": f"msg-upload-user-{uuid4().hex[:6]}",
                "role": "user",
                "response_type": "chat",
                "timestamp": now,
                "content": (
                    f"Uploaded paperwork: {filename}"
                    + (f" - Note: {notes}" if notes.strip() else "")
                ),
                "uploaded_file_name": filename,
                "citations": [],
                "offer_plan_build": False,
            },
            {
                "id": f"msg-upload-ai-{uuid4().hex[:6]}",
                "role": "assistant",
                "response_type": "chat",
                "timestamp": now,
                "content": assistant_reply,
                "citations": [],
                "offer_plan_build": CITIZEN_STATE.get("plan_status") in ("idle", "researching"),
            },
        ]
    )

    _append_receipt(
        agency="Alberta Direct Multimodal Document Intake",
        action=(
            f"Analyzed uploaded document '{filename}' ({document_type})"
            if extraction_mode == "gemini_vision"
            else f"Received uploaded document '{filename}' ({document_type})"
        ),
        reference_id=upload_ref,
        status="verified",
        data_shared=(
            f"Processed {size_bytes} bytes ({extraction_mode}) into your verified session profile; "
            "nothing shared externally without your approval."
        ),
    )
    _sync_active_case()
    return {
        "uploaded": True,
        "reference_id": upload_ref,
        "filename": filename,
        "content_type": content_type,
        "size_bytes": size_bytes,
        "document_type": document_type,
        "extraction_mode": extraction_mode,
        "extracted_fields": extracted,
        "extracted_summary": assistant_reply,
        "notes": notes,
        "state": CITIZEN_STATE,
    }
