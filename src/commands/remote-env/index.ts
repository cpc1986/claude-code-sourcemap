import type { Command } from '../../commands.js'
// TODO: glm-code cleanup - removed policyLimits import
import { isClaudeAISubscriber } from '../../utils/auth.js'

export default {
  type: 'local-jsx',
  name: 'remote-env',
  description: 'Configure the default remote environment for teleport sessions',
  isEnabled: () =>
    isClaudeAISubscriber(), // TODO: glm-code cleanup - removed isPolicyAllowed
  get isHidden() {
    return !isClaudeAISubscriber() // TODO: glm-code cleanup - removed isPolicyAllowed
  },
  load: () => import('./remote-env.js'),
} satisfies Command
