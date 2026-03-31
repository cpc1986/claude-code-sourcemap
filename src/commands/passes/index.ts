import type { Command } from '../../commands.js'
// TODO: glm-code cleanup - removed referral import

export default {
  type: 'local-jsx',
  name: 'passes',
  get description() {
    return 'Share a free week of Claude Code with friends'
  },
  get isHidden() {
    return true // TODO: glm-code cleanup - hidden since referral API removed
  },
  load: () => import('./passes.js'),
} satisfies Command
