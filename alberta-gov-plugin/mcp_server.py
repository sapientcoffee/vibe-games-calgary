#!/usr/bin/env python3
"""Alberta Direct SEP-1865 Antigravity MCP App stdio server.

Exposes scenario-agnostic citizen workflow tools backed by BACKEND_URL
and serves the single-file interactive ui://alberta-workflow/flow widget.
"""

from __future__ import annotations

import os
from pathlib import Path
from typing import Any

import httpx
from mcp.types import CallToolResult, TextContent

try:
    from mcp.server.mcpserver import MCPServer
except ImportError:
    from mcp.server.fastmcp import FastMCP as MCPServer  # type: ignore[no-redef]


UI_RESOURCE_URI = "ui://alberta-workflow/flow"
UI_MIME_TYPE = "text/html;profile=mcp-app"
DEFAULT_BACKEND_URL = "http://127.0.0.1:8000"

WORKFLOW_TOOL_META: dict[str, Any] = {
    "ui": {
        "resourceUri": UI_RESOURCE_URI,
    }
}

STATUS_TOOL_META: dict[str, Any] = {
    "ui": {
        "resourceUri": UI_RESOURCE_URI,
    },
    "com.google.antigravity/ui": {
        "entrypoints": [
            {
                "type": "aux_pane",
                "title": "Alberta Direct Flow",
            }
        ]
    },
}

mcp = MCPServer("alberta-direct")


def _backend_url() -> str:
    return os.getenv("BACKEND_URL", DEFAULT_BACKEND_URL).rstrip("/")


def _ui_html_path() -> Path:
    override = os.getenv("ALBERTA_APP_HTML", "").strip()
    if override:
        return Path(override)
    return Path(__file__).resolve().parent / "ui" / "dist" / "index.html"


def _human_status(status: str) -> str:
    mapping = {
        "completed": "Completed",
        "awaiting_approval": "Waiting for your approval",
        "pending": "Queued",
        "in_progress": "In progress",
        "paused_manual": "Waiting for in-person or human step",
        "paused_review": "Waiting for specialist review",
        "paper_mail_selected": "Printable paper form selected",
        "revoked": "Paused by citizen",
        "error": "Needs attention",
    }
    return mapping.get(status, status.replace("_", " ").capitalize() if status else "Pending")


def _format_plain_summary(state: dict[str, Any], heading: str = "") -> str:
    """Produce a plain-language citizen summary with zero bare acronyms."""
    lines: list[str] = []
    if heading:
        lines.append(heading)

    persona = state.get("persona") or {}
    persona_name = str(persona.get("name") or "Resident")
    city = str(persona.get("city") or "Alberta")
    plan_status = str(state.get("plan_status") or "idle")
    lines.append(f"Resident: {persona_name} ({city}) | Plan status: {_human_status(plan_status)}")

    steps = state.get("steps") or []
    if isinstance(steps, list) and steps:
        completed = sum(1 for s in steps if isinstance(s, dict) and s.get("status") == "completed")
        lines.append(f"Workflow progress: {completed} of {len(steps)} steps completed.")
        for step in steps:
            if not isinstance(step, dict):
                continue
            wave = step.get("wave", 1)
            agency = str(step.get("agency") or "Provincial Service")
            action = str(step.get("action") or "Planned step")
            st = _human_status(str(step.get("status") or "pending"))
            lines.append(f"- Wave {wave} | {agency}: {action} [{st}]")
    else:
        lines.append("No workflow steps are active yet. Ask Alberta Direct to build a plan to review your steps.")

    pending = state.get("pending_consent") or {}
    if isinstance(pending, dict) and pending.get("required"):
        summary = str(pending.get("plain_language_summary") or "Review your masked personal details and approve to proceed.")
        lines.append(f"Action waiting for your approval: {summary}")

    receipts = state.get("audit_receipts") or []
    if isinstance(receipts, list) and receipts:
        lines.append(f"Official receipts recorded: {len(receipts)}.")

    conflicts = [c for c in (state.get("conflicts") or []) if isinstance(c, dict) and not c.get("resolved")]
    if conflicts:
        lines.append(f"Profile items needing your review: {len(conflicts)}.")

    return "\n".join(lines)


def _error_state(message: str, session_id: str = "") -> dict[str, Any]:
    return {
        "session_id": session_id or "alberta-direct-offline",
        "plan_status": "error",
        "error": message,
        "steps": [],
        "thoughts": [],
        "audit_receipts": [],
        "conflicts": [],
        "pending_consent": {
            "required": False,
            "tool_name": "",
            "plain_language_summary": "",
            "masked_pii": [],
        },
        "metrics": {
            "steps_completed": 0,
            "steps_total": 0,
        },
    }


async def _fetch_workflow_state(session_id: str = "") -> tuple[dict[str, Any], str | None]:
    url = f"{_backend_url()}/workflow-state"
    params = {"session_id": session_id} if session_id else None
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.get(url, params=params)
            resp.raise_for_status()
            data = resp.json()
            if isinstance(data, dict):
                return data, None
            return _error_state("Backend returned an unexpected response format.", session_id), "Unexpected response format"
    except Exception as exc:
        err = f"Could not reach the Alberta Direct service at {_backend_url()} ({exc}). Start the backend service and refresh."
        return _error_state(err, session_id), err


@mcp.tool(
    name="run_citizen_workflow",
    description=(
        "Start or update a citizen service workflow in Alberta Direct for a resident goal, "
        "returning plain-language guidance and live workflow steps for review."
    ),
    meta=WORKFLOW_TOOL_META,
)
async def run_citizen_workflow(goal: str = "", persona_id: str = "") -> CallToolResult:
    """Trigger workflow planning or return current workflow state from the shared backend."""
    base = _backend_url()
    payload: dict[str, Any] = {}
    if goal.strip():
        payload["goal"] = goal.strip()
        payload["message"] = goal.strip()
    if persona_id.strip():
        payload["persona_id"] = persona_id.strip()

    state: dict[str, Any]
    heading = "Alberta Direct Workflow"

    if payload:
        try:
            async with httpx.AsyncClient(timeout=25.0) as client:
                resp = await client.post(f"{base}/workflow/run", json=payload)
                if resp.status_code < 400:
                    body = resp.json()
                    if isinstance(body, dict) and isinstance(body.get("state"), dict):
                        state = body["state"]
                    elif isinstance(body, dict) and ("steps" in body or "plan_status" in body):
                        state = body
                    else:
                        state, _ = await _fetch_workflow_state()
                    heading = "Alberta Direct Workflow Updated"
                else:
                    detail = resp.text[:240]
                    state, fetch_err = await _fetch_workflow_state()
                    if not fetch_err:
                        state["notice"] = f"Workflow request returned HTTP {resp.status_code}: {detail}"
                        heading = "Alberta Direct Current Workflow State"
                    else:
                        state = _error_state(f"Workflow request failed (HTTP {resp.status_code}): {detail}")
                        return CallToolResult(
                            content=[TextContent(type="text", text=state["error"])],
                            structured_content=state,
                            isError=True,
                        )
        except Exception as exc:
            err = f"Unable to run the workflow against {base} ({exc})."
            state = _error_state(err)
            return CallToolResult(
                content=[TextContent(type="text", text=err)],
                structured_content=state,
                isError=True,
            )
    else:
        state, err = await _fetch_workflow_state()
        if err:
            return CallToolResult(
                content=[TextContent(type="text", text=err)],
                structured_content=state,
                isError=True,
            )

    summary = _format_plain_summary(state, heading=heading)
    return CallToolResult(
        content=[TextContent(type="text", text=summary)],
        structured_content=state,
    )


@mcp.tool(
    name="approve_pending_action",
    description=(
        "Record the citizen's explicit approval or revocation for pending workflow actions, "
        "executing approved provincial steps in dependency order and updating official receipts."
    ),
    meta=WORKFLOW_TOOL_META,
)
async def approve_pending_action(session_id: str = "ab-demo-01", approved: bool = True) -> CallToolResult:
    """Submit citizen approval or revocation to POST /consent/approve."""
    base = _backend_url()
    try:
        async with httpx.AsyncClient(timeout=20.0) as client:
            resp = await client.post(
                f"{base}/consent/approve",
                json={"session_id": session_id, "approved": approved},
            )
            resp.raise_for_status()
            body = resp.json()
            if isinstance(body, dict) and isinstance(body.get("state"), dict):
                state = body["state"]
            elif isinstance(body, dict) and ("steps" in body or "plan_status" in body):
                state = body
            else:
                state, _ = await _fetch_workflow_state(session_id)
    except Exception as exc:
        err = f"Could not record your approval decision with {base} ({exc})."
        state = _error_state(err, session_id)
        return CallToolResult(
            content=[TextContent(type="text", text=err)],
            structured_content=state,
            isError=True,
        )

    heading = (
        "Citizen approval recorded and approved steps executed."
        if approved
        else "Citizen approval revoked; pending submissions remain paused."
    )
    summary = _format_plain_summary(state, heading=heading)
    return CallToolResult(
        content=[TextContent(type="text", text=summary)],
        structured_content=state,
    )


@mcp.tool(
    name="show_workflow_status",
    description=(
        "Fetch the latest Alberta Direct workflow state, including wave steps, verified profile sharing, "
        "appointments, pending approvals, reception pass, and official receipts."
    ),
    meta=STATUS_TOOL_META,
)
async def show_workflow_status(session_id: str = "ab-demo-01") -> CallToolResult:
    """Read live state from GET /workflow-state."""
    state, err = await _fetch_workflow_state(session_id)
    if err:
        return CallToolResult(
            content=[TextContent(type="text", text=err)],
            structured_content=state,
            isError=True,
        )
    summary = _format_plain_summary(state, heading="Alberta Direct Live Workflow Status")
    return CallToolResult(
        content=[TextContent(type="text", text=summary)],
        structured_content=state,
    )


@mcp.resource(
    UI_RESOURCE_URI,
    name="alberta_workflow_flow",
    title="Alberta Direct Interactive Workflow Flow",
    description="Single-file Government of Alberta interactive workflow, approval, and receipts view.",
    mime_type=UI_MIME_TYPE,
)
def read_workflow_ui() -> str:
    """Read the bundled single-file HTML fresh from disk on every resource request."""
    html_path = _ui_html_path()
    if not html_path.is_file():
        return (
            "<!doctype html><html lang='en'><head><meta charset='utf-8'>"
            "<title>Alberta Direct</title></head>"
            "<body style='font-family:system-ui,sans-serif;padding:24px;color:#333333;'>"
            "<h1>Alberta Direct view not built yet</h1>"
            "<p>Run npm --prefix alberta-gov-plugin/ui run build to generate ui/dist/index.html.</p>"
            "</body></html>"
        )
    return html_path.read_text(encoding="utf-8")


if __name__ == "__main__":
    mcp.run(transport="stdio")
