// [glm-code] Bridge permission callbacks stub

export interface BridgePermissionCallbacks {
  onPermissionResponse?: (response: unknown) => void
}

export interface BridgePermissionResponse {
  approved: boolean
  requestId: string
}

export function isBridgePermissionResponse(_value: unknown): _value is BridgePermissionResponse {
  return false
}
