// [glm-code] Chrome skill stub - Chrome extension integration removed for GLM

import { BASE_CHROME_PROMPT } from '../../utils/claudeInChrome/prompt.js'
import { shouldAutoEnableClaudeInChrome } from '../../utils/claudeInChrome/setup.js'
import { registerBundledSkill } from '../bundledSkills.js'

export function registerClaudeInChromeSkill(): void {
  // [glm-code] Chrome skill disabled - returns a no-op registration
  registerBundledSkill({
    name: 'claude-in-chrome',
    description: '[Disabled in GLM] Chrome browser automation',
    whenToUse: 'Not available in GLM',
    allowedTools: [],
    userInvocable: false,
    isEnabled: () => false,
    async getPromptForCommand() {
      return [{ type: 'text', text: 'Chrome integration is not available in GLM' }]
    },
  })
}
