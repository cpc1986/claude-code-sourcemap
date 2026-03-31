// biome-ignore-all assist/source/organizeImports: ANT-ONLY import markers must not be reordered
/**
 * GLM-Code model registry. All Claude model references have been replaced
 * with GLM equivalents. Only the firstParty provider is supported.
 */
import { getMainLoopModelOverride } from '../../bootstrap/state.js'
import {
  getSubscriptionType,
  isClaudeAISubscriber,
  isMaxSubscriber,
  isProSubscriber,
  isTeamPremiumSubscriber,
} from '../auth.js'
import {
  has1mContext,
  is1mContextDisabled,
} from '../context.js'
import { isEnvTruthy } from '../envUtils.js'
import { getModelStrings, resolveOverriddenModel } from './modelStrings.js'
import { getSettings_DEPRECATED } from '../settings/settings.js'
import type { PermissionMode } from '../permissions/PermissionMode.js'
import { getAPIProvider } from './providers.js'
import { isModelAllowed } from './modelAllowlist.js'
import { type ModelAlias, isModelAlias } from './aliases.js'
import { capitalize } from '../stringUtils.js'

export type ModelShortName = string
export type ModelName = string
export type ModelSetting = ModelName | ModelAlias | null

export function getSmallFastModel(): ModelName {
  return process.env.ANTHROPIC_SMALL_FAST_MODEL || 'glm-4-flash'
}

export function isNonCustomOpusModel(model: ModelName): boolean {
  // In GLM-Code, "opus" maps to glm-5.1-beta
  return model === 'glm-5.1-beta'
}

/**
 * Helper to get the model from /model (including via /config), the --model flag, environment variable,
 * or the saved settings. The returned value can be a model alias if that's what the user specified.
 * Undefined if the user didn't configure anything, in which case we fall back to
 * the default (null).
 *
 * Priority order within this function:
 * 1. Model override during session (from /model command) - highest priority
 * 2. Model override at startup (from --model flag)
 * 3. ANTHROPIC_MODEL environment variable
 * 4. Settings (from user's saved settings)
 */
export function getUserSpecifiedModelSetting(): ModelSetting | undefined {
  let specifiedModel: ModelSetting | undefined

  const modelOverride = getMainLoopModelOverride()
  if (modelOverride !== undefined) {
    specifiedModel = modelOverride
  } else {
    const settings = getSettings_DEPRECATED() || {}
    specifiedModel = process.env.ANTHROPIC_MODEL || settings.model || undefined
  }

  // Ignore the user-specified model if it's not in the availableModels allowlist.
  if (specifiedModel && !isModelAllowed(specifiedModel)) {
    return undefined
  }

  return specifiedModel
}

/**
 * Get the main loop model to use for the current session.
 *
 * Model Selection Priority Order:
 * 1. Model override during session (from /model command) - highest priority
 * 2. Model override at startup (from --model flag)
 * 3. ANTHROPIC_MODEL environment variable
 * 4. Settings (from user's saved settings)
 * 5. Built-in default (glm-5.1-beta)
 *
 * @returns The resolved model name to use
 */
export function getMainLoopModel(): ModelName {
  const model = getUserSpecifiedModelSetting()
  if (model !== undefined && model !== null) {
    return parseUserSpecifiedModel(model)
  }
  return getDefaultMainLoopModel()
}

export function getBestModel(): ModelName {
  return 'glm-5.1-beta'
}

/** Default Opus-equivalent model: GLM-5.1-Beta */
export function getDefaultOpusModel(): ModelName {
  if (process.env.ANTHROPIC_DEFAULT_OPUS_MODEL) {
    return process.env.ANTHROPIC_DEFAULT_OPUS_MODEL
  }
  return 'glm-5.1-beta'
}

/** Default Sonnet-equivalent model: GLM-4-Plus */
export function getDefaultSonnetModel(): ModelName {
  if (process.env.ANTHROPIC_DEFAULT_SONNET_MODEL) {
    return process.env.ANTHROPIC_DEFAULT_SONNET_MODEL
  }
  return 'glm-4-plus'
}

/** Default Haiku-equivalent model: GLM-4-Flash */
export function getDefaultHaikuModel(): ModelName {
  if (process.env.ANTHROPIC_DEFAULT_HAIKU_MODEL) {
    return process.env.ANTHROPIC_DEFAULT_HAIKU_MODEL
  }
  return 'glm-4-flash'
}

/**
 * Get the model to use for runtime, depending on the runtime context.
 * @param params Subset of the runtime context to determine the model to use.
 * @returns The model to use
 */
export function getRuntimeMainLoopModel(params: {
  permissionMode: PermissionMode
  mainLoopModel: string
  exceeds200kTokens?: boolean
}): ModelName {
  const { permissionMode, mainLoopModel, exceeds200kTokens = false } = params

  // opusplan uses Opus-equivalent in plan mode without [1m] suffix.
  if (
    getUserSpecifiedModelSetting() === 'opusplan' &&
    permissionMode === 'plan' &&
    !exceeds200kTokens
  ) {
    return getDefaultOpusModel()
  }

  // haiku in plan mode upgrades to sonnet
  if (getUserSpecifiedModelSetting() === 'haiku' && permissionMode === 'plan') {
    return getDefaultSonnetModel()
  }

  return mainLoopModel
}

/**
 * Get the default main loop model setting.
 *
 * This handles the built-in default:
 * - GLM-5.1-Beta (Opus-equivalent) for Max and Team Premium users
 * - GLM-4-Plus (Sonnet-equivalent) for all other users
 *
 * @returns The default model setting to use
 */
export function getDefaultMainLoopModelSetting(): ModelName | ModelAlias {
  // Max users get Opus-equivalent as default
  if (isMaxSubscriber()) {
    return getDefaultOpusModel()
  }

  // Team Premium gets Opus-equivalent (same as Max)
  if (isTeamPremiumSubscriber()) {
    return getDefaultOpusModel()
  }

  // PAYG, Enterprise, Team Standard, and Pro get Sonnet-equivalent as default
  return getDefaultSonnetModel()
}

/**
 * Synchronous operation to get the default main loop model to use
 * (bypassing any user-specified values).
 */
export function getDefaultMainLoopModel(): ModelName {
  return parseUserSpecifiedModel(getDefaultMainLoopModelSetting())
}

/**
 * Canonicalize a GLM model name. In GLM-Code, the model IDs are already
 * short canonical names, so we just lowercase them.
 */
export function firstPartyNameToCanonical(name: ModelName): ModelShortName {
  return name.toLowerCase()
}

/**
 * Maps a full model string to a shorter canonical version.
 * For GLM models, the canonical name is the model ID itself.
 */
export function getCanonicalName(fullModelName: ModelName): ModelShortName {
  // Resolve overridden model IDs back to canonical names.
  return firstPartyNameToCanonical(resolveOverriddenModel(fullModelName))
}

/** Description for the default model shown to users */
export function getClaudeAiUserDefaultModelDescription(
  _fastMode = false,
): string {
  if (isMaxSubscriber() || isTeamPremiumSubscriber()) {
    return 'GLM-5.1-Beta · Most capable for complex work'
  }
  return 'GLM-4-Plus · Best for everyday tasks'
}

export function renderDefaultModelSetting(
  setting: ModelName | ModelAlias,
): string {
  if (setting === 'opusplan') {
    return 'GLM-5.1-Beta in plan mode, else GLM-4-Plus'
  }
  return renderModelName(parseUserSpecifiedModel(setting))
}

export function getOpus46PricingSuffix(_fastMode: boolean): string {
  // Cost tracking is simplified for GLM models
  return ''
}

export function isOpus1mMergeEnabled(): boolean {
  // GLM models do not use 1M context merge
  return false
}

export function renderModelSetting(setting: ModelName | ModelAlias): string {
  if (setting === 'opusplan') {
    return 'Opus Plan'
  }
  if (isModelAlias(setting)) {
    return capitalize(setting)
  }
  return renderModelName(setting)
}

/**
 * Returns a human-readable display name for known GLM models, or null
 * if the model is not recognized.
 */
export function getPublicModelDisplayName(model: ModelName): string | null {
  switch (model) {
    case 'glm-5.1-beta':
      return 'GLM-5.1-Beta'
    case 'glm-5.1-beta[1m]':
      return 'GLM-5.1-Beta (1M context)'
    case 'glm-4-plus':
      return 'GLM-4-Plus'
    case 'glm-4-plus[1m]':
      return 'GLM-4-Plus (1M context)'
    case 'glm-4-flash':
      return 'GLM-4-Flash'
    case 'glm-4-long':
      return 'GLM-4-Long'
    default:
      return null
  }
}

function maskModelCodename(baseName: string): string {
  // Mask only the first dash-separated segment (the codename), preserve the rest
  const [codename = '', ...rest] = baseName.split('-')
  const masked =
    codename.slice(0, 3) + '*'.repeat(Math.max(0, codename.length - 3))
  return [masked, ...rest].join('-')
}

export function renderModelName(model: ModelName): string {
  const publicName = getPublicModelDisplayName(model)
  if (publicName) {
    return publicName
  }
  if (process.env.USER_TYPE === 'ant') {
    const resolved = parseUserSpecifiedModel(model)
    if (resolved !== model) {
      return `${model} (${resolved})`
    }
    return resolved
  }
  return model
}

/**
 * Returns a safe author name for public display (e.g., in git commit trailers).
 * Returns "GLM {ModelName}" for publicly known models.
 */
export function getPublicModelName(model: ModelName): string {
  const publicName = getPublicModelDisplayName(model)
  if (publicName) {
    return `GLM ${publicName}`
  }
  return `GLM (${model})`
}

/**
 * Returns a full model name for use in this session, possibly after resolving
 * a model alias.
 *
 * Supports [1m] suffix on any model alias (e.g., haiku[1m], sonnet[1m]).
 *
 * @param modelInput The model alias or name provided by the user.
 */
export function parseUserSpecifiedModel(
  modelInput: ModelName | ModelAlias,
): ModelName {
  const modelInputTrimmed = modelInput.trim()
  const normalizedModel = modelInputTrimmed.toLowerCase()

  const has1mTag = has1mContext(normalizedModel)
  const modelString = has1mTag
    ? normalizedModel.replace(/\[1m]$/i, '').trim()
    : normalizedModel

  if (isModelAlias(modelString)) {
    switch (modelString) {
      case 'opusplan':
        return getDefaultSonnetModel() + (has1mTag ? '[1m]' : '')
      case 'sonnet':
        return getDefaultSonnetModel() + (has1mTag ? '[1m]' : '')
      case 'haiku':
        return getDefaultHaikuModel() + (has1mTag ? '[1m]' : '')
      case 'opus':
        return getDefaultOpusModel() + (has1mTag ? '[1m]' : '')
      case 'best':
        return getBestModel()
      default:
    }
  }

  // Preserve original case for custom model names
  if (has1mTag) {
    return modelInputTrimmed.replace(/\[1m\]$/i, '').trim() + '[1m]'
  }
  return modelInputTrimmed
}

/**
 * Resolves a skill's `model:` frontmatter against the current model, carrying
 * the `[1m]` suffix over when the target family supports it.
 */
export function resolveSkillModelOverride(
  skillModel: string,
  currentModel: string,
): string {
  if (has1mContext(skillModel) || !has1mContext(currentModel)) {
    return skillModel
  }
  // GLM models support 1M context on glm-5.1-beta and glm-4-plus
  const resolved = parseUserSpecifiedModel(skillModel)
  if (resolved.startsWith('glm-5.1') || resolved.startsWith('glm-4-plus')) {
    return skillModel + '[1m]'
  }
  return skillModel
}

/**
 * Opt-out for the legacy model remap (not applicable for GLM, always enabled).
 */
export function isLegacyModelRemapEnabled(): boolean {
  return true
}

export function modelDisplayString(model: ModelSetting): string {
  if (model === null) {
    if (process.env.USER_TYPE === 'ant') {
      return `Default for Ants (${renderDefaultModelSetting(getDefaultMainLoopModelSetting())})`
    } else if (isClaudeAISubscriber()) {
      return `Default (${getClaudeAiUserDefaultModelDescription()})`
    }
    return `Default (${getDefaultMainLoopModel()})`
  }
  const resolvedModel = parseUserSpecifiedModel(model)
  return model === resolvedModel ? resolvedModel : `${model} (${resolvedModel})`
}

/** Marketing name mapping for GLM models */
export function getMarketingNameForModel(modelId: string): string | undefined {
  const has1m = modelId.toLowerCase().includes('[1m]')
  const canonical = getCanonicalName(modelId)

  if (canonical.includes('glm-5.1')) {
    return has1m ? 'GLM-5.1-Beta (with 1M context)' : 'GLM-5.1-Beta'
  }
  if (canonical.includes('glm-4-plus')) {
    return has1m ? 'GLM-4-Plus (with 1M context)' : 'GLM-4-Plus'
  }
  if (canonical.includes('glm-4-flash')) {
    return 'GLM-4-Flash'
  }
  if (canonical.includes('glm-4-long')) {
    return 'GLM-4-Long'
  }

  return undefined
}

export function normalizeModelStringForAPI(model: string): string {
  return model.replace(/\[(1|2)m\]/gi, '')
}
