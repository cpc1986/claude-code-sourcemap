// [glm-code] Bridge status util stub

export interface BridgeStatus {
  connected: boolean
  url?: string
  error?: string
}

export function getBridgeStatus(): BridgeStatus {
  return { connected: false }
}

export function buildBridgeConnectUrl(): string {
  return ''
}

export function buildActiveFooterText(): string {
  return ''
}

export function buildIdleFooterText(): string {
  return ''
}

export const FAILED_FOOTER_TEXT = ''

export function computeGlimmerIndex(_index: number): number {
  return 0
}

export function computeShimmerSegments(_width: number): number[] {
  return []
}

export const SHIMMER_INTERVAL_MS = 100
