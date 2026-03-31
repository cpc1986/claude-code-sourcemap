import { GLM_5_1_BETA_CONFIG } from '../model/configs.js'

// In GLM-Code, new teammates default to the Opus-equivalent model (GLM-5.1-Beta).
// Only firstParty provider is supported, so no provider-aware lookup needed.
export function getHardcodedTeammateModelFallback(): string {
  return GLM_5_1_BETA_CONFIG.firstParty
}
