// [glm-code] Bridge REPL handle stub

import type { ReplBridgeHandle } from './replBridge.js'

let _handle: ReplBridgeHandle | null = null

export function getReplBridgeHandle(): ReplBridgeHandle | null {
  return _handle
}

export function setReplBridgeHandle(handle: ReplBridgeHandle | null): void {
  _handle = handle
}
