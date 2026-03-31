import type { Command } from '../../commands.js'
import { getFeatureValue_CACHED_MAY_BE_STALE } from '../../services/analytics/growthbook.js'
// TODO: glm-code cleanup - removed policyLimits import

const web = {
  type: 'local-jsx',
  name: 'web-setup',
  description:
    'Setup Claude Code on the web (requires connecting your GitHub account)',
  availability: ['claude-ai'],
  isEnabled: () =>
    getFeatureValue_CACHED_MAY_BE_STALE('tengu_cobalt_lantern', false), // TODO: glm-code cleanup - removed isPolicyAllowed
  get isHidden() {
    return false // TODO: glm-code cleanup - removed isPolicyAllowed
  },
  load: () => import('./remote-setup.js'),
} satisfies Command

export default web
