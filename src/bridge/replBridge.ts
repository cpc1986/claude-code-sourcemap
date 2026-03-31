// [glm-code] Bridge REPL stub

export interface BridgeState {
  connected: boolean
  error?: string
}

export interface ReplBridgeHandle {
  readonly state: BridgeState
  disconnect(): Promise<void>
}

export function validateBridgeId(_id: string): boolean {
  return false
}
