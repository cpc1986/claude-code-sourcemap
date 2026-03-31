import type { ModelName } from './model.js'

// GLM models only use firstParty provider (no Bedrock/Vertex/Foundry)
export type ModelConfig = { firstParty: ModelName }

export const GLM_5_1_BETA_CONFIG = { firstParty: 'glm-5.1-beta' } as const
export const GLM_4_PLUS_CONFIG = { firstParty: 'glm-4-plus' } as const
export const GLM_4_FLASH_CONFIG = { firstParty: 'glm-4-flash' } as const
export const GLM_4_LONG_CONFIG = { firstParty: 'glm-4-long' } as const

// Backward-compatible aliases mapping Claude model names to GLM equivalents
export const CLAUDE_OPUS_4_6_CONFIG = GLM_5_1_BETA_CONFIG
export const CLAUDE_SONNET_4_6_CONFIG = GLM_4_PLUS_CONFIG
export const CLAUDE_HAIKU_4_5_CONFIG = GLM_4_FLASH_CONFIG
export const CLAUDE_OPUS_4_5_CONFIG = GLM_5_1_BETA_CONFIG
export const CLAUDE_OPUS_4_1_CONFIG = GLM_5_1_BETA_CONFIG
export const CLAUDE_OPUS_4_CONFIG = GLM_5_1_BETA_CONFIG
export const CLAUDE_SONNET_4_5_CONFIG = GLM_4_PLUS_CONFIG
export const CLAUDE_SONNET_4_CONFIG = GLM_4_PLUS_CONFIG
export const CLAUDE_3_7_SONNET_CONFIG = GLM_4_PLUS_CONFIG
export const CLAUDE_3_5_V2_SONNET_CONFIG = GLM_4_PLUS_CONFIG
export const CLAUDE_3_5_HAIKU_CONFIG = GLM_4_FLASH_CONFIG

export const ALL_MODEL_CONFIGS = {
  glm51beta: GLM_5_1_BETA_CONFIG,
  glm4plus: GLM_4_PLUS_CONFIG,
  glm4flash: GLM_4_FLASH_CONFIG,
  glm4long: GLM_4_LONG_CONFIG,
  // Backward-compatible keys (resolve to GLM models)
  haiku35: GLM_4_FLASH_CONFIG,
  haiku45: GLM_4_FLASH_CONFIG,
  sonnet35: GLM_4_PLUS_CONFIG,
  sonnet37: GLM_4_PLUS_CONFIG,
  sonnet40: GLM_4_PLUS_CONFIG,
  sonnet45: GLM_4_PLUS_CONFIG,
  sonnet46: GLM_4_PLUS_CONFIG,
  opus40: GLM_5_1_BETA_CONFIG,
  opus41: GLM_5_1_BETA_CONFIG,
  opus45: GLM_5_1_BETA_CONFIG,
  opus46: GLM_5_1_BETA_CONFIG,
} as const satisfies Record<string, ModelConfig>

export type ModelKey = keyof typeof ALL_MODEL_CONFIGS

/** Union of all canonical first-party model IDs */
export type CanonicalModelId =
  (typeof ALL_MODEL_CONFIGS)[ModelKey]['firstParty']

/** Runtime list of canonical model IDs */
export const CANONICAL_MODEL_IDS = Object.values(ALL_MODEL_CONFIGS).map(
  c => c.firstParty,
) as [CanonicalModelId, ...CanonicalModelId[]]

/** Map canonical ID -> internal short key. Used to apply settings-based modelOverrides. */
export const CANONICAL_ID_TO_KEY: Record<CanonicalModelId, ModelKey> =
  Object.fromEntries(
    (Object.entries(ALL_MODEL_CONFIGS) as [ModelKey, ModelConfig][]).map(
      ([key, cfg]) => [cfg.firstParty, key],
    ),
  ) as Record<CanonicalModelId, ModelKey>
