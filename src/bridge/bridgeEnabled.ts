// [glm-code] Bridge stub - Remote Control bridge removed for GLM

export function isBridgeEnabled(): boolean {
  return false
}

export function isCcrMirrorEnabled(): boolean {
  return false
}

export async function getBridgeDisabledReason(): Promise<string | null> {
  return 'Bridge is not available in GLM'
}

export function checkBridgeMinVersion(): string | null {
  return 'Bridge is not available in GLM'
}
