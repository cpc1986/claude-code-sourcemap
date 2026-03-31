/**
 * Model capabilities for GLM-Code.
 *
 * GLM models do not support dynamic capability fetching via the Anthropic API,
 * so this module provides static capabilities and disables the remote refresh.
 */

export type ModelCapability = {
  id: string
  max_input_tokens?: number
  max_tokens?: number
}

// Static capabilities for GLM models
const GLM_MODEL_CAPABILITIES: ModelCapability[] = [
  {
    id: 'glm-5.1-beta',
    max_input_tokens: 128000,
    max_tokens: 16384,
  },
  {
    id: 'glm-4-plus',
    max_input_tokens: 128000,
    max_tokens: 4096,
  },
  {
    id: 'glm-4-flash',
    max_input_tokens: 128000,
    max_tokens: 4096,
  },
  {
    id: 'glm-4-long',
    max_input_tokens: 1048576,
    max_tokens: 4096,
  },
]

export function getModelCapability(model: string): ModelCapability | undefined {
  const m = model.toLowerCase()
  const exact = GLM_MODEL_CAPABILITIES.find(c => c.id.toLowerCase() === m)
  if (exact) return exact
  return GLM_MODEL_CAPABILITIES.find(c => m.includes(c.id.toLowerCase()))
}

/**
 * No-op for GLM models. The Anthropic models.list() endpoint is not available.
 */
export async function refreshModelCapabilities(): Promise<void> {
  // GLM models use static capabilities; no remote refresh needed.
}
