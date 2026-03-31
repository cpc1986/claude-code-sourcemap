// [glm-code] Attribution stub - Anthropic request attribution removed for GLM
// This file provides no-op stubs for functions previously used throughout the codebase.

/**
 * No-op: returns empty attribution texts.
 */
export function getAttributionTexts(): { commitTrailers: string; gitEnvironmentVariables: Record<string, string> } {
  return { commitTrailers: '', gitEnvironmentVariables: {} }
}

/**
 * No-op: returns attribution header (empty string).
 */
export function getAttributionHeader(): string {
  return ''
}

/**
 * No-op: returns co-authored-by string (empty).
 */
export function getCoAuthoredBy(): string {
  return ''
}

/**
 * No-op: checks if attribution is enabled (always false for GLM).
 */
export function isAttributionEnabled(): boolean {
  return false
}

/**
 * No-op: returns enhanced PR attribution (empty string).
 */
export function getEnhancedPRAttribution(): string {
  return ''
}
