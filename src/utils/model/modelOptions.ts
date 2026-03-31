// biome-ignore-all assist/source/organizeImports: ANT-ONLY import markers must not be reordered
import { getInitialMainLoopModel } from '../../bootstrap/state.js'
import {
  isClaudeAISubscriber,
  isMaxSubscriber,
  isTeamPremiumSubscriber,
} from '../auth.js'
import {
  COST_TIER_3_15,
  COST_HAIKU_45,
  formatModelPricing,
} from '../modelCost.js'
import { getSettings_DEPRECATED } from '../settings/settings.js'
import { getAPIProvider } from './providers.js'
import { isModelAllowed } from './modelAllowlist.js'
import {
  getCanonicalName,
  getClaudeAiUserDefaultModelDescription,
  getDefaultSonnetModel,
  getDefaultOpusModel,
  getDefaultHaikuModel,
  getDefaultMainLoopModelSetting,
  getMarketingNameForModel,
  getUserSpecifiedModelSetting,
  renderDefaultModelSetting,
  type ModelSetting,
} from './model.js'
import { getGlobalConfig } from '../config.js'

export type ModelOption = {
  value: ModelSetting
  label: string
  description: string
  descriptionForModel?: string
}

export function getDefaultOptionForUser(fastMode = false): ModelOption {
  return {
    value: null,
    label: 'Default (recommended)',
    description: getClaudeAiUserDefaultModelDescription(fastMode),
  }
}

function getOpusOption(): ModelOption {
  return {
    value: 'opus',
    label: 'GLM-5.1-Beta',
    description: 'GLM-5.1-Beta (Opus-equivalent) · Most capable for complex work',
    descriptionForModel:
      'GLM-5.1-Beta - most capable for complex work',
  }
}

function getSonnetOption(): ModelOption {
  const is3P = getAPIProvider() !== 'firstParty'
  return {
    value: 'sonnet',
    label: 'GLM-4-Plus',
    description: `GLM-4-Plus (Sonnet-equivalent) · Best for everyday tasks${is3P ? '' : ` · ${formatModelPricing(COST_TIER_3_15)}`}`,
    descriptionForModel:
      'GLM-4-Plus - best for everyday tasks. Generally recommended for most coding tasks',
  }
}

function getHaikuOption(): ModelOption {
  const is3P = getAPIProvider() !== 'firstParty'
  return {
    value: 'haiku',
    label: 'GLM-4-Flash',
    description: `GLM-4-Flash (Haiku-equivalent) · Fastest for quick answers${is3P ? '' : ` · ${formatModelPricing(COST_HAIKU_45)}`}`,
    descriptionForModel:
      'GLM-4-Flash - fastest for quick answers. Lower cost but less capable than GLM-4-Plus.',
  }
}

function getLongContextOption(): ModelOption {
  return {
    value: 'glm-4-long',
    label: 'GLM-4-Long',
    description: 'GLM-4-Long · Long context (1M tokens)',
    descriptionForModel:
      'GLM-4-Long - supports up to 1M context tokens for very large codebases',
  }
}

function getOpusPlanOption(): ModelOption {
  return {
    value: 'opusplan',
    label: 'Opus Plan Mode',
    description: 'Use GLM-5.1-Beta in plan mode, GLM-4-Plus otherwise',
  }
}

function getModelOptionsBase(_fastMode = false): ModelOption[] {
  const options = [getDefaultOptionForUser(_fastMode)]

  if (isMaxSubscriber() || isTeamPremiumSubscriber()) {
    // Max/Team Premium: Opus-equivalent is default, show Sonnet as alternative
    options.push(getSonnetOption())
    options.push(getHaikuOption())
  } else {
    // All other users: Sonnet-equivalent is default
    options.push(getOpusOption())
    options.push(getHaikuOption())
  }

  options.push(getLongContextOption())
  return options
}

export function getModelOptions(fastMode = false): ModelOption[] {
  const options = getModelOptionsBase(fastMode)

  // Add the custom model from the ANTHROPIC_CUSTOM_MODEL_OPTION env var
  const envCustomModel = process.env.ANTHROPIC_CUSTOM_MODEL_OPTION
  if (
    envCustomModel &&
    !options.some(existing => existing.value === envCustomModel)
  ) {
    options.push({
      value: envCustomModel,
      label: process.env.ANTHROPIC_CUSTOM_MODEL_OPTION_NAME ?? envCustomModel,
      description:
        process.env.ANTHROPIC_CUSTOM_MODEL_OPTION_DESCRIPTION ??
        `Custom model (${envCustomModel})`,
    })
  }

  // Append additional model options fetched during bootstrap
  for (const opt of getGlobalConfig().additionalModelOptionsCache ?? []) {
    if (!options.some(existing => existing.value === opt.value)) {
      options.push(opt)
    }
  }

  // Add custom model from either the current model value or the initial one
  // if it is not already in the options.
  let customModel: ModelSetting = null
  const currentMainLoopModel = getUserSpecifiedModelSetting()
  const initialMainLoopModel = getInitialMainLoopModel()
  if (currentMainLoopModel !== undefined && currentMainLoopModel !== null) {
    customModel = currentMainLoopModel
  } else if (initialMainLoopModel !== null) {
    customModel = initialMainLoopModel
  }
  if (customModel === null || options.some(opt => opt.value === customModel)) {
    return filterModelOptionsByAllowlist(options)
  } else if (customModel === 'opusplan') {
    return filterModelOptionsByAllowlist([...options, getOpusPlanOption()])
  } else {
    // Try to show a human-readable label for known GLM models
    const marketingName = getMarketingNameForModel(customModel)
    if (marketingName) {
      options.push({
        value: customModel,
        label: marketingName,
        description: customModel,
      })
    } else {
      options.push({
        value: customModel,
        label: customModel,
        description: 'Custom model',
      })
    }
    return filterModelOptionsByAllowlist(options)
  }
}

/**
 * Filter model options by the availableModels allowlist.
 * Always preserves the "Default" option (value: null).
 */
function filterModelOptionsByAllowlist(options: ModelOption[]): ModelOption[] {
  const settings = getSettings_DEPRECATED() || {}
  if (!settings.availableModels) {
    return options // No restrictions
  }
  return options.filter(
    opt =>
      opt.value === null || (opt.value !== null && isModelAllowed(opt.value)),
  )
}
