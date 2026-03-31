#!/bin/bash
# run-glm.sh - Start GLM proxy and launch Claude Code CLI
#
# Usage:
#   export GLM_API_KEY="your-key"
#   ./run-glm.sh                    # Interactive mode
#   ./run-glm.sh -p "hello"         # One-shot mode

set -e

PROXY_PORT="${PROXY_PORT:-8976}"
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROXY_SCRIPT="$SCRIPT_DIR/glm-proxy.mjs"

# --- Prerequisites ---
if [ -z "$GLM_API_KEY" ]; then
  echo "Error: GLM_API_KEY is not set"
  echo "  export GLM_API_KEY=\"your-key\""
  exit 1
fi

if ! command -v claude &>/dev/null; then
  echo "Error: 'claude' CLI not found. Install with:"
  echo "  npm install -g @anthropic-ai/claude-code"
  exit 1
fi

if [ ! -f "$PROXY_SCRIPT" ]; then
  echo "Error: $PROXY_SCRIPT not found"
  exit 1
fi

# --- Kill stale proxy ---
if lsof -ti:$PROXY_PORT >/dev/null 2>&1; then
  echo "[glm-code] Killing existing proxy on port $PROXY_PORT..."
  lsof -ti:$PROXY_PORT | xargs kill 2>/dev/null || true
  sleep 0.5
fi

# --- Start proxy ---
echo "[glm-code] Starting proxy on :$PROXY_PORT -> ${GLM_BASE_URL:-https://open.bigmodel.cn/api/paas/v4} (${GLM_MODEL:-glm-5.1})"
GLM_API_KEY=$GLM_API_KEY GLM_BASE_URL=$GLM_BASE_URL GLM_MODEL=$GLM_MODEL PROXY_PORT=$PROXY_PORT node "$PROXY_SCRIPT" &
PROXY_PID=$!

# Wait for ready
for i in $(seq 1 20); do
  if curl -sf "http://localhost:$PROXY_PORT/health" >/dev/null 2>&1; then
    break
  fi
  if [ $i -eq 20 ]; then
    echo "Error: Proxy failed to start"
    kill $PROXY_PID 2>/dev/null; exit 1
  fi
  sleep 0.25
done

echo "[glm-code] Proxy ready (PID: $PROXY_PID)"
echo ""

# --- Cleanup on exit ---
cleanup() {
  kill $PROXY_PID 2>/dev/null; wait $PROXY_PID 2>/dev/null
  echo "[glm-code] Stopped."
}
trap cleanup EXIT INT TERM

# --- Launch Claude Code ---
ANTHROPIC_BASE_URL="http://localhost:$PROXY_PORT" \
ANTHROPIC_API_KEY="sk-glm-code" \
DISABLE_PROMPT_CACHING=1 \
CLAUDE_CODE_DISABLE_THINKING=1 \
claude "$@"
