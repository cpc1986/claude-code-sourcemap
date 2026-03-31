// [glm-code] Billing stub - Anthropic billing integration removed for GLM
// This file provides no-op stubs for functions previously used throughout the codebase.

/**
 * No-op: returns false (no console billing access in GLM).
 */
export function hasConsoleBillingAccess(): boolean {
  return false
}

/**
 * No-op: returns false (no claude.ai billing access in GLM).
 */
export function hasClaudeAiBillingAccess(): boolean {
  return false
}

/**
 * No-op: sets mock billing access override (no-op).
 */
export function setMockBillingAccessOverride(_value: boolean | undefined): void {
  // No-op
}
