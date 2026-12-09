"""Smoke test suite for Alberta Direct Shared FastAPI Backend."""

from __future__ import annotations

import json
from pathlib import Path

from fastapi.testclient import TestClient

from server import app


def run_all() -> None:
    client = TestClient(app)

    # 1. Health endpoint
    health = client.get("/api/health")
    assert health.status_code == 200, health.text
    hdata = health.json()
    for key in ("status", "live_ready", "adk_reachable", "agent_status", "provider", "model_id"):
        assert key in hdata, f"Missing health key: {key}"
    assert hdata["status"] == "ok"
    assert hdata["live_ready"] is True

    # 2. Workflow state matches contract keys
    state_resp = client.get("/workflow-state")
    assert state_resp.status_code == 200, state_resp.text
    state = state_resp.json()
    contract = json.loads(
        (Path(__file__).resolve().parent.parent / "docs" / "STATE_CONTRACT.json").read_text(
            encoding="utf-8"
        )
    )
    for key in contract.keys():
        assert key in state, f"Missing STATE_CONTRACT key: {key}"

    # 3. OpenAPI exposes all 5 documented ministry routes
    openapi = client.get("/openapi.json")
    assert openapi.status_code == 200
    paths = openapi.json().get("paths", {})
    expected_ministry_paths = [
        "/ministries/wcb/worker-report",
        "/ministries/wcb/employer-notice",
        "/ministries/wcb/income-replacement",
        "/ministries/health/ois-appointment",
        "/ministries/federal/ei-sickness-bridge",
    ]
    for path in expected_ministry_paths:
        assert path in paths, f"Missing OpenAPI path: {path}"
        post_spec = paths[path]["post"]
        assert post_spec.get("operationId"), f"Missing operationId on {path}"
        assert post_spec.get("description"), f"Missing docstring on {path}"

    # 4. API-side consent guard returns HTTP 403 without approved consent_grant_id
    denied = client.post("/ministries/wcb/worker-report", json={"worker_full_name": "Dev Patel"})
    assert denied.status_code == 403, f"Expected 403, got {denied.status_code}"

    # 5. Proactive trigger updates plan_status to awaiting_review
    trig = client.post("/webhook/proactive-trigger", json={"trigger_type": "ed_visit"})
    assert trig.status_code == 200
    assert trig.json()["plan_status"] == "awaiting_review"

    # 6. Paper form selection disables electronic sharing on federal bridge step
    paper = client.post(
        "/paper-form/select",
        json={"step_id": "step_federal_ei_bridge", "delivery_method": "paper_mail"},
    )
    assert paper.status_code == 200
    federal_step = next(s for s in paper.json()["steps"] if s["id"] == "step_federal_ei_bridge")
    assert federal_step["paper_form"]["chosen_paper_mail"] is True
    assert federal_step["status"] == "paper_form_ready"

    # 7. Consent approval executes Wave 1 -> hydrates Wave 2 -> pauses manual_in_person
    approved = client.post("/consent/approve", json={"approved": True})
    assert approved.status_code == 200
    adata = approved.json()
    artifacts = adata["emitted_artifacts"]
    assert artifacts.get("wcb_claim_number") == "WCB-AB-2026-84721"
    assert artifacts.get("employer_notice_id") == "WCB-EMP-C040-5519"
    assert artifacts.get("payout_schedule_id") == "WCB-PAY-2026-90412"
    step_map = {s["id"]: s for s in adata["steps"]}
    assert step_map["step_wcb_worker_report"]["status"] == "completed"
    assert step_map["step_wcb_employer_notice"]["status"] == "completed"
    assert step_map["step_wcb_income_replacement"]["status"] == "completed"
    assert step_map["step_ois_clinic_appointment"]["status"] == "awaiting_appointment"
    assert step_map["step_federal_ei_bridge"]["status"] == "paper_form_ready"

    # 8. Appointment booking completes in-person clinic step and updates QR pass
    booked = client.post(
        "/appointments/book",
        json={
            "step_id": "step_ois_clinic_appointment",
            "location": "Edmonton Central Occupational Injury Service Clinic",
            "date_time": "Tomorrow at 9:30 AM",
        },
    )
    assert booked.status_code == 200
    bdata = booked.json()
    assert len(bdata["appointments"]) == 1
    assert bdata["plan_status"] == "completed"
    assert "Edmonton Central" in bdata["qr_express_pass"]["clinic_name"]

    # 9. Conflict resolution
    resolved = client.post(
        "/conflicts/resolve",
        json={
            "conflict_id": "conflict-employer-address",
            "selected_value": "Northstar Structural Steel Ltd. (Edmonton Yard - from recent paystub)",
        },
    )
    assert resolved.status_code == 200
    assert resolved.json()["conflicts"][0]["resolved"] is True

    # 10. Adaptive communication profile (Age 18 + Hands-Free Voice Mode)
    comm = client.post(
        "/profile/communication",
        json={"preset": "young_adult_18", "hands_free_mode": True},
    )
    assert comm.status_code == 200
    assert comm.json()["communication_profile"]["age"] == 18
    assert comm.json()["communication_profile"]["hands_free_mode"] is True

    # 11. Multipart document upload
    upload = client.post(
        "/workflow/upload",
        files={"file": ("discharge-slip.txt", b"Royal Alexandra ED Discharge Summary", "text/plain")},
        data={"document_type": "discharge_slip", "notes": "ER slip"},
    )
    assert upload.status_code == 200
    assert upload.json()["uploaded"] is True
    assert upload.json()["size_bytes"] > 0

    # 11. Live Mode workflow/run returns explicit 503 when ADK is unreachable
    live_err = client.post(
        "/workflow/run",
        json={"goal": "What needs to be done for my injury?", "allow_mock_fallback": False},
    )
    assert live_err.status_code in (200, 503), live_err.text
    if live_err.status_code == 503:
        assert live_err.json()["execution_mode"] == "adk_error"

    # 12. Reset restores clean seed state
    reset = client.post("/reset")
    assert reset.status_code == 200
    assert reset.json()["plan_status"] == "idle"
    assert reset.json()["appointments"] == []

    print("ALL_FASTAPI_SMOKE_TESTS_PASSED")


if __name__ == "__main__":
    run_all()
