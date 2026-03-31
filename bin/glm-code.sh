#!/usr/bin/env bash
# GLM Code - AI coding assistant powered by GLM models
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"

# Set default environment variables for GLM
export GLM_API_KEY="${GLM_API_KEY:-${ANTHROPIC_API_KEY:-}}"
export GLM_BASE_URL="${GLM_BASE_URL:-https://dev.bigmodel.cn/api/anthropic}"
export GLM_MODEL="${GLM_MODEL:-glm-5.1-beta}"

# Run the built CLI if available, otherwise run from source
if [ -f "$PROJECT_DIR/dist/main.js" ]; then
  exec bun "$PROJECT_DIR/dist/main.js" "$@"
else
  exec bun "$PROJECT_DIR/src/main.tsx" "$@"
fi
