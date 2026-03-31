// [glm-code] mTLS stub - Anthropic mTLS configuration removed for GLM
// This file provides no-op stubs for functions previously used by proxy.ts

import type { Agent } from 'http'

export interface TLSConfig {
  cert?: string
  key?: string
  passphrase?: string
}

/**
 * No-op: returns undefined (no mTLS agent configured).
 */
export function getMTLSAgent(): Agent | undefined {
  return undefined
}

/**
 * No-op: returns undefined (no mTLS config).
 */
export function getMTLSConfig(): TLSConfig | undefined {
  return undefined
}

/**
 * No-op: returns empty object (no TLS fetch options).
 */
export function getTLSFetchOptions(): Record<string, unknown> {
  return {}
}

/**
 * No-op: clears mTLS cache (nothing to clear).
 */
export function clearMTLSCache(): void {
  // No-op
}

/**
 * No-op: configures global mTLS (nothing to configure).
 */
export function configureGlobalMTLS(): void {
  // No-op
}

/**
 * No-op: returns undefined WebSocket TLS options.
 */
export function getWebSocketTLSOptions(): Record<string, unknown> | undefined {
  return undefined
}
