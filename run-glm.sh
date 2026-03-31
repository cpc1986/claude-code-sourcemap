#!/bin/bash
# run-glm.sh - Start GLM proxy and launch Claude Code
#
# Usage:
#   # Set your GLM credentials first:
#   export GLM_API_KEY="your-glm-api-key"
#   export GLM_BASE_URL="https://open.bigmodel.cn/api/paas/v4"  # or your custom endpoint
#
#   # Then run:
#   ./run-glm.sh                    # Start interactive Claude Code
#   ./run-glm.sh -p "hello world"   # One-shot mode
#   ./run-glm.sh --model glm-5.1    # With model flag

set -e

# --- Configuration ---
PROXY_PORT="${PROXY_PORT:-8976}"
GLM_MODEL="${GLM_MODEL:-glm-5.1}"

# --- Check prerequisites ---
if [ -z "$GLM_API_KEY" ]; then
  echo "Error: GLM_API_KEY environment variable is not set"
  echo ""
  echo "Please set it before running:"
  echo "  export GLM_API_KEY=\"your-glm-api-key\""
  echo "  export GLM_BASE_URL=\"https://open.bigmodel.cn/api/paas/v4\"  # optional, defaults to ZhipuAI"
  exit 1
fi

# --- Resolve paths ---
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROXY_SCRIPT="$SCRIPT_DIR/glm-proxy.mjs"

if [ ! -f "$PROXY_SCRIPT" ]; then
  echo "Error: $PROXY_SCRIPT not found"
  exit 1
fi

# --- Kill any existing proxy on this port ---
if lsof -ti:$PROXY_PORT >/dev/null 2>&1; then
  echo "[run-glm] Killing existing proxy on port $PROXY_PORT..."
  lsof -ti$PROXY_PORT | xargs kill 2>/dev/null || true
  sleep 0.5
fi

# --- Start proxy in background ---
echo "[run-glm] Starting GLM proxy on port $PROXY_PORT..."
PROXY_PORT=$PROXY_PORT GLM_MODEL=$GLM_MODEL node "$PROXY_SCRIPT" &
PROXY_PID=$!

# Wait for proxy to be ready
RETRIES=0
MAX_RETRIES=20
while ! curl -s "http://localhost:$PROXY_PORT/health" > /dev/null 2>&1; do
  RETRIES=$((RETRIES + 1))
  if [ $RETRIES -ge $MAX_RETRIES ]; then
    echo "Error: Proxy failed to start within $((MAX_RETRIES * 250))ms"
    kill $PROXY_PID 2>/dev/null || true
    exit 1
  fi
  sleep 0.25
done

echo "[run-glm] Proxy ready (PID: $PROXY_PID)"
echo "[run-glm] Model: $GLM_MODEL"
echo "[run-glm] Endpoint: ${GLM_BASE_URL:-https://open.bigmodel.cn/api/paas/v4}"
echo ""

# --- Set Claude Code environment variables ---
export ANTHROPIC_BASE_URL="http://localhost:$PROXY_PORT"
export ANTHROPIC_API_KEY="sk-glm-proxy-placeholder"

# Disable features not supported by GLM
export DISABLE_PROMPT_CACHING=1
export CLAUDE_CODE_DISABLE_THINKING=1
export CLAUDE_CODE_MAX_OUTPUT_TOKENS=4096

# --- Launch Claude Code ---
cleanup() {
  echo ""
  echo "[run-glm] Stopping proxy (PID: $PROXY_PID)..."
  kill $PROXY_PID 2>/dev/null || true
  wait $PROXY_PID 2>/dev/null || true
  echo "[run-glm] Done."
}
trap cleanup EXIT INT TERM

echo "[run-glm] Launching Claude Code..."
echo "-----------------------------------"

# Execute claude with all arguments passed through
claude "$@"
