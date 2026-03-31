// [glm-code] Chrome setup stub - Chrome extension integration removed for GLM

export function shouldEnableClaudeInChrome(_chrome?: boolean): boolean {
  return false
}

export function shouldAutoEnableClaudeInChrome(): boolean {
  return false
}

export function setupClaudeInChrome(): { mcpConfig: Record<string, unknown>; allowedTools: string[]; systemPrompt: string } {
  return { mcpConfig: {}, allowedTools: [], systemPrompt: '' }
}

export function isChromeExtensionInstalled(): boolean {
  return false
}
