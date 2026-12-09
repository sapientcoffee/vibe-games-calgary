#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PYKIT_PYTHON="${HOME}/.cache/vibe-games-v2/py-kit/.venv/bin/python"

if [ -x "${PYKIT_PYTHON}" ]; then
  exec "${PYKIT_PYTHON}" "${SCRIPT_DIR}/mcp_server.py"
fi

if [ -x "${SCRIPT_DIR}/.venv/bin/python" ]; then
  exec "${SCRIPT_DIR}/.venv/bin/python" "${SCRIPT_DIR}/mcp_server.py"
fi

exec python3 "${SCRIPT_DIR}/mcp_server.py"
