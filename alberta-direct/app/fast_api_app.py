# Copyright 2026 Google LLC
#
# Licensed under the Apache License, Version 2.0 (the "License");
# you may not use this file except in compliance with the License.
# You may obtain a copy of the License at
#
#     https://www.apache.org/licenses/LICENSE-2.0
#
# Unless required by applicable law or agreed to in writing, software
# distributed under the License is distributed on an "AS IS" BASIS,
# WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
# See the License for the specific language governing permissions and
# limitations under the License.

"""FastAPI entry point for the Alberta Direct ADK 2.x service (port 8082)."""

from __future__ import annotations

import contextlib
import logging
import os
from collections.abc import AsyncIterator

from a2a.server.tasks import InMemoryTaskStore
from dotenv import load_dotenv
from fastapi import FastAPI
from google.adk.cli.fast_api import get_fast_api_app
from google.adk.runners import Runner

from app.app_utils import services
from app.app_utils.a2a import attach_a2a_routes

logger = logging.getLogger(__name__)
load_dotenv()

DEFAULT_ALLOWED_ORIGINS = [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "http://localhost:8000",
    "http://127.0.0.1:8000",
    "http://localhost:8082",
    "http://127.0.0.1:8082",
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:15173",
    "http://127.0.0.1:15173",
]

env_origins = [
    origin.strip()
    for origin in os.getenv("ALLOW_ORIGINS", "").split(",")
    if origin.strip()
]
allow_origins = sorted(set(DEFAULT_ALLOWED_ORIGINS + env_origins))

# Guard optional Google Cloud Logging / ADC checks so local GEMINI_API_KEY or
# offline fixture sessions never crash on startup.
_gcp_logging_ready = False
if os.getenv("OTEL_TO_CLOUD", "").strip().lower() in {"1", "true", "yes"}:
    try:
        import google.auth
        from google.cloud import logging as google_cloud_logging

        google.auth.default()
        google_cloud_logging.Client()
        _gcp_logging_ready = True
    except Exception as exc:
        logger.warning("Skipping Cloud Logging initialization locally: %s", exc)
        _gcp_logging_ready = False

otel_to_cloud = _gcp_logging_ready
os.environ.setdefault("OTEL_TRACES_SAMPLER", "always_on")

AGENT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def _detect_provider() -> tuple[bool, str]:
    use_vertex = os.getenv("GOOGLE_GENAI_USE_VERTEXAI", "").strip().lower() in {
        "1",
        "true",
        "yes",
    }
    if use_vertex and os.getenv("GOOGLE_CLOUD_PROJECT", "").strip():
        return True, "vertex"
    if os.getenv("GEMINI_API_KEY", "").strip() or os.getenv("GOOGLE_API_KEY", "").strip():
        return True, "aistudio"
    if os.getenv("GOOGLE_CLOUD_PROJECT", "").strip():
        return True, "vertex"
    return False, "fixture_only"


@contextlib.asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    from app.agent import app as adk_app
    from app.agent import root_agent

    runner = Runner(
        app=adk_app,
        session_service=services.get_session_service(),
        artifact_service=services.get_artifact_service(),
        auto_create_session=True,
    )
    app.state.runner = runner
    app.state.agent_app_name = adk_app.name
    try:
        await attach_a2a_routes(
            app,
            agent=root_agent,
            runner=runner,
            task_store=InMemoryTaskStore(),
            rpc_path=f"/a2a/{adk_app.name}",
        )
    except Exception as exc:
        logger.warning("A2A route registration skipped: %s", exc)
    yield


app: FastAPI = get_fast_api_app(
    agents_dir=AGENT_DIR,
    web=True,
    artifact_service_uri=services.ARTIFACT_SERVICE_URI,
    allow_origins=allow_origins,
    session_service_uri=services.SESSION_SERVICE_URI,
    otel_to_cloud=otel_to_cloud,
    lifespan=lifespan,
)
app.title = "alberta-direct"
app.description = "ADK 2.x Workflow API for Alberta Direct: Workplace Injury Support"


@app.get("/api/health")
async def api_health() -> dict[str, object]:
    """Cloud-safe health endpoint reporting ADK readiness and model provider."""
    live_ready, provider = _detect_provider()
    model_id = os.getenv("MODEL_ID", "gemini-4-neon").strip() or "gemini-4-neon"
    return {
        "status": "ok",
        "live_ready": live_ready,
        "adk_reachable": True,
        "agent_status": "ready",
        "provider": provider,
        "model_id": model_id,
    }


if __name__ == "__main__":
    import uvicorn

    port = int(os.getenv("ADK_PORT", "8082"))
    uvicorn.run(app, host="127.0.0.1", port=port)
