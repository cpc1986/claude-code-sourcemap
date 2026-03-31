import Anthropic, { type ClientOptions } from '@anthropic-ai/sdk'
import { getUserAgent } from 'src/utils/http.js'
import { getProxyFetchOptions } from 'src/utils/proxy.js'

/**
 * GLM Code API Client
 *
 * Connects to the GLM API endpoint which supports the Anthropic Messages API format.
 *
 * Environment variables:
 * - GLM_API_KEY: API key for GLM endpoint
 * - GLM_BASE_URL: Base URL for GLM API (default: https://dev.bigmodel.cn/api/anthropic)
 * - API_TIMEOUT_MS: Request timeout in milliseconds (default: 600000)
 */

export async function getAnthropicClient({
  apiKey,
  maxRetries,
  fetchOverride,
  source,
}: {
  apiKey?: string
  maxRetries: number
  fetchOverride?: ClientOptions['fetch']
  source?: string
}): Promise<Anthropic> {
  const defaultHeaders: { [key: string]: string } = {
    'x-app': 'cli',
    'User-Agent': getUserAgent(),
  }

  const resolvedFetch = buildFetch(fetchOverride, source)

  return new Anthropic({
    apiKey: apiKey || process.env.GLM_API_KEY,
    baseURL: process.env.GLM_BASE_URL || 'https://dev.bigmodel.cn/api/anthropic',
    defaultHeaders,
    maxRetries,
    timeout: parseInt(process.env.API_TIMEOUT_MS || String(600 * 1000), 10),
    dangerouslyAllowBrowser: true,
    fetchOptions: getProxyFetchOptions({
      forAnthropicAPI: true,
    }) as ClientOptions['fetchOptions'],
    ...(resolvedFetch && {
      fetch: resolvedFetch,
    }),
  })
}

export const CLIENT_REQUEST_ID_HEADER = 'x-client-request-id'

function buildFetch(
  fetchOverride: ClientOptions['fetch'],
  _source: string | undefined,
): ClientOptions['fetch'] {
  // eslint-disable-next-line eslint-plugin-n/no-unsupported-features/node-builtins
  const inner = fetchOverride ?? globalThis.fetch
  return (input, init) => {
    return inner(input, init)
  }
}
