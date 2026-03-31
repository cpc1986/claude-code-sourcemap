#!/usr/bin/env node
/**
 * GLM Proxy - Anthropic API to OpenAI-compatible API adapter
 *
 * Translates between Anthropic Messages API format and OpenAI Chat Completions format.
 * This allows Claude Code CLI to use GLM models (glm-5.1) via OpenAI-compatible endpoints.
 *
 * Usage:
 *   GLM_API_KEY=your-key GLM_BASE_URL=https://open.bigmodel.cn/api/paas/v4 node glm-proxy.mjs
 *
 * Environment variables:
 *   GLM_API_KEY   - GLM API key (required)
 *   GLM_BASE_URL  - GLM API base URL (default: https://open.bigmodel.cn/api/paas/v4)
 *   GLM_MODEL     - Model name (default: glm-5.1)
 *   PROXY_PORT    - Proxy listen port (default: 8976)
 */

import http from 'node:http'
import { randomUUID } from 'node:crypto'

// --- Configuration ---
const PORT = parseInt(process.env.PROXY_PORT || '8976', 10)
const GLM_BASE_URL = process.env.GLM_BASE_URL || 'https://open.bigmodel.cn/api/paas/v4'
const GLM_API_KEY = process.env.GLM_API_KEY || ''
const GLM_MODEL = process.env.GLM_MODEL || 'glm-5.1'

if (!GLM_API_KEY) {
  console.error('[glm-proxy] ERROR: GLM_API_KEY environment variable is required')
  process.exit(1)
}

// --- Anthropic ↔ OpenAI format converters ---

/**
 * Convert Anthropic tools format to OpenAI function calling format.
 */
function anthropicToolsToOpenAI(tools) {
  if (!tools || tools.length === 0) return undefined
  return tools.map(tool => ({
    type: 'function',
    function: {
      name: tool.name,
      description: tool.description || '',
      parameters: tool.input_schema || { type: 'object', properties: {} },
    },
  }))
}

/**
 * Convert Anthropic messages to OpenAI messages format.
 * Handles: text, image, tool_use, tool_result content blocks.
 */
function anthropicMessagesToOpenAI(messages, systemPrompt) {
  const openaiMessages = []

  // Add system prompt as a system message
  if (systemPrompt) {
    const text = typeof systemPrompt === 'string'
      ? systemPrompt
      : systemPrompt.map(b => b.text).join('\n')
    openaiMessages.push({ role: 'system', content: text })
  }

  for (const msg of messages) {
    if (msg.role === 'user') {
      const converted = convertUserMessage(msg)
      openaiMessages.push(...converted)
    } else if (msg.role === 'assistant') {
      const converted = convertAssistantMessage(msg)
      openaiMessages.push(...converted)
    }
  }

  return openaiMessages
}

function convertUserMessage(msg) {
  const results = []

  if (typeof msg.content === 'string') {
    results.push({ role: 'user', content: msg.content })
    return results
  }

  if (!Array.isArray(msg.content)) {
    results.push({ role: 'user', content: String(msg.content) })
    return results
  }

  // Separate tool_result blocks from other content
  const toolResults = []
  const otherBlocks = []

  for (const block of msg.content) {
    if (block.type === 'tool_result') {
      toolResults.push(block)
    } else {
      otherBlocks.push(block)
    }
  }

  // Build the main user message from non-tool-result blocks
  if (otherBlocks.length > 0) {
    const parts = []
    for (const block of otherBlocks) {
      if (block.type === 'text') {
        parts.push({ type: 'text', text: block.text })
      } else if (block.type === 'image' && block.source) {
        const { media_type, data } = block.source
        parts.push({
          type: 'image_url',
          image_url: { url: `data:${media_type};base64,${data}` },
        })
      } else if (block.type === 'document' && block.source) {
        // Document not well-supported in OpenAI format, convert to text description
        parts.push({ type: 'text', text: `[Document: ${block.source.media_type}]` })
      }
    }
    if (parts.length > 0) {
      results.push({ role: 'user', content: parts.length === 1 && parts[0].type === 'text' ? parts[0].text : parts })
    }
  }

  // Add tool results as separate tool messages
  for (const tr of toolResults) {
    let content = ''
    if (typeof tr.content === 'string') {
      content = tr.content
    } else if (Array.isArray(tr.content)) {
      content = tr.content
        .filter(b => b.type === 'text')
        .map(b => b.text)
        .join('\n')
    }
    results.push({
      role: 'tool',
      tool_call_id: tr.tool_use_id,
      content: content || '(empty result)',
    })
  }

  // If nothing was added, add a minimal user message
  if (results.length === 0) {
    results.push({ role: 'user', content: '' })
  }

  return results
}

function convertAssistantMessage(msg) {
  if (typeof msg.content === 'string') {
    return [{ role: 'assistant', content: msg.content }]
  }

  if (!Array.isArray(msg.content)) {
    return [{ role: 'assistant', content: String(msg.content || '') }]
  }

  const textParts = []
  const toolCalls = []

  for (const block of msg.content) {
    if (block.type === 'text') {
      textParts.push(block.text)
    } else if (block.type === 'tool_use') {
      toolCalls.push({
        id: block.id,
        type: 'function',
        function: {
          name: block.name,
          arguments: typeof block.input === 'string' ? block.input : JSON.stringify(block.input || {}),
        },
      })
    } else if (block.type === 'thinking' || block.type === 'redacted_thinking') {
      // Skip thinking blocks - not supported in OpenAI format
    }
  }

  const result = {
    role: 'assistant',
    content: textParts.join('') || null,
  }

  if (toolCalls.length > 0) {
    result.tool_calls = toolCalls
  }

  return [result]
}

/**
 * Convert Anthropic stop reason to OpenAI finish reason
 */
function anthropicStopToOpenAI(stopReason) {
  switch (stopReason) {
    case 'end_turn': return 'stop'
    case 'tool_use': return 'tool_calls'
    case 'max_tokens': return 'length'
    case 'stop_sequence': return 'stop'
    default: return 'stop'
  }
}

/**
 * Convert OpenAI finish reason to Anthropic stop reason
 */
function openaiFinishToAnthropic(finishReason) {
  switch (finishReason) {
    case 'stop': return 'end_turn'
    case 'tool_calls': return 'tool_use'
    case 'length': return 'max_tokens'
    case 'content_filter': return 'end_turn'
    default: return 'end_turn'
  }
}

/**
 * Build an Anthropic-format request body from the incoming request,
 * then convert it to an OpenAI-format request body.
 */
function convertRequest(anthropicBody) {
  // Extract system prompt
  const systemPrompt = anthropicBody.system || null

  // Convert messages
  const messages = anthropicMessagesToOpenAI(anthropicBody.messages || [], systemPrompt)

  // Convert tools
  const tools = anthropicToolsToOpenAI(anthropicBody.tools)

  // Build OpenAI request
  const openaiBody = {
    model: GLM_MODEL,
    messages,
    max_tokens: anthropicBody.max_tokens || 4096,
    stream: anthropicBody.stream || false,
  }

  if (tools && tools.length > 0) {
    openaiBody.tools = tools
  }

  if (anthropicBody.temperature !== undefined) {
    openaiBody.temperature = anthropicBody.temperature
  }

  if (anthropicBody.top_p !== undefined) {
    openaiBody.top_p = anthropicBody.top_p
  }

  if (anthropicBody.stop_sequences && anthropicBody.stop_sequences.length > 0) {
    openaiBody.stop = anthropicBody.stop_sequences
  }

  // Note: these Anthropic-specific fields are intentionally NOT forwarded:
  // metadata, betas, thinking, output_config, cache_control, speed, effort

  return openaiBody
}

// --- Non-streaming response conversion ---

function convertNonStreamingResponse(openaiResponse, originalModel) {
  const choice = openaiResponse.choices?.[0]
  if (!choice) {
    return {
      id: `msg_${randomUUID().replace(/-/g, '').slice(0, 24)}`,
      type: 'message',
      role: 'assistant',
      content: [{ type: 'text', text: '' }],
      model: originalModel || GLM_MODEL,
      stop_reason: 'end_turn',
      stop_sequence: null,
      usage: { input_tokens: 0, output_tokens: 0 },
    }
  }

  const content = []

  // Text content
  if (choice.message?.content) {
    content.push({ type: 'text', text: choice.message.content })
  }

  // Tool calls
  if (choice.message?.tool_calls) {
    for (const tc of choice.message.tool_calls) {
      content.push({
        type: 'tool_use',
        id: tc.id,
        name: tc.function?.name || '',
        input: JSON.parse(tc.function?.arguments || '{}'),
      })
    }
  }

  // If no content at all, add empty text
  if (content.length === 0) {
    content.push({ type: 'text', text: '' })
  }

  return {
    id: `msg_${randomUUID().replace(/-/g, '').slice(0, 24)}`,
    type: 'message',
    role: 'assistant',
    content,
    model: originalModel || GLM_MODEL,
    stop_reason: openaiFinishToAnthropic(choice.finish_reason),
    stop_sequence: null,
    usage: {
      input_tokens: openaiResponse.usage?.prompt_tokens || 0,
      output_tokens: openaiResponse.usage?.completion_tokens || 0,
      cache_creation_input_tokens: 0,
      cache_read_input_tokens: 0,
    },
  }
}

// --- Streaming SSE conversion ---

/**
 * State machine for converting OpenAI streaming chunks to Anthropic SSE events.
 */
class StreamConverter {
  constructor(originalModel) {
    this.originalModel = originalModel
    this.messageId = `msg_${randomUUID().replace(/-/g, '').slice(0, 24)}`
    this.contentBlockIndex = -1
    this.currentBlockType = null // 'text' | 'tool_use' | null
    this.started = false
    this.usage = { input_tokens: 0, output_tokens: 0 }
    this.toolCallMap = new Map() // index -> { id, name }
    this.outputTokens = 0
  }

  /**
   * Convert a single OpenAI streaming chunk to Anthropic SSE events.
   * Returns an array of { event, data } objects.
   */
  convertChunk(chunk) {
    const events = []

    if (!chunk.choices || chunk.choices.length === 0) {
      return events
    }

    const choice = chunk.choices[0]
    const delta = choice.delta || {}

    // Emit message_start on first chunk
    if (!this.started) {
      this.started = true
      this.usage.input_tokens = chunk.usage?.prompt_tokens || 0
      events.push(this.makeMessageStart())
    }

    // Track output tokens
    this.outputTokens++

    // Handle text content
    if (delta.content !== undefined && delta.content !== null) {
      if (this.currentBlockType !== 'text') {
        // Close previous block if any
        if (this.currentBlockType !== null) {
          events.push(this.makeContentBlockStop())
        }
        // Start text block
        this.contentBlockIndex++
        this.currentBlockType = 'text'
        events.push(this.makeContentBlockStart('text', {}))
      }

      if (delta.content !== '') {
        events.push(this.makeContentBlockDelta({
          type: 'text_delta',
          text: delta.content,
        }))
      }
    }

    // Handle tool calls
    if (delta.tool_calls) {
      for (const tc of delta.tool_calls) {
        const tcIndex = tc.index ?? 0

        // Track tool call metadata
        if (tc.id || tc.function?.name) {
          this.toolCallMap.set(tcIndex, {
            id: tc.id || `toolu_${randomUUID().replace(/-/g, '').slice(0, 24)}`,
            name: tc.function?.name || '',
          })
        }

        // If we're in text mode, close the text block
        if (this.currentBlockType === 'text') {
          events.push(this.makeContentBlockStop())
          this.currentBlockType = null
        }

        // Start new tool_use block if this is a new tool call
        if (this.currentBlockType !== 'tool_use' || this.toolCallMap.size > this.contentBlockIndex + 1) {
          if (this.currentBlockType === 'tool_use') {
            events.push(this.makeContentBlockStop())
          }
          this.contentBlockIndex++
          this.currentBlockType = 'tool_use'
          const meta = this.toolCallMap.get(tcIndex) || { id: `toolu_${tcIndex}`, name: '' }
          events.push(this.makeContentBlockStart('tool_use', {
            id: meta.id,
            name: meta.name || tc.function?.name || '',
          }))
        }

        // Send input_json_delta
        if (tc.function?.arguments) {
          events.push(this.makeContentBlockDelta({
            type: 'input_json_delta',
            partial_json: tc.function.arguments,
          }))
        }
      }
    }

    // Handle finish
    if (choice.finish_reason) {
      // Close any open block
      if (this.currentBlockType !== null) {
        events.push(this.makeContentBlockStop())
        this.currentBlockType = null
      }

      const stopReason = openaiFinishToAnthropic(choice.finish_reason)
      events.push(this.makeMessageDelta(stopReason))
      events.push(this.makeMessageStop())
    }

    return events
  }

  /**
   * Finalize: if stream ended without finish_reason, close gracefully.
   */
  finalize() {
    const events = []
    if (this.started) {
      if (this.currentBlockType !== null) {
        events.push(this.makeContentBlockStop())
      }
      events.push(this.makeMessageDelta('end_turn'))
      events.push(this.makeMessageStop())
    }
    return events
  }

  makeMessageStart() {
    return {
      event: 'message_start',
      data: {
        type: 'message_start',
        message: {
          id: this.messageId,
          type: 'message',
          role: 'assistant',
          content: [],
          model: this.originalModel || GLM_MODEL,
          stop_reason: null,
          stop_sequence: null,
          usage: {
            input_tokens: this.usage.input_tokens,
            output_tokens: 0,
            cache_creation_input_tokens: 0,
            cache_read_input_tokens: 0,
          },
        },
      },
    }
  }

  makeContentBlockStart(type, extra) {
    const block = { type, ...extra }
    if (type === 'text') {
      block.text = ''
    } else if (type === 'tool_use') {
      block.input = {}
    }
    return {
      event: 'content_block_start',
      data: {
        type: 'content_block_start',
        index: this.contentBlockIndex,
        content_block: block,
      },
    }
  }

  makeContentBlockDelta(delta) {
    return {
      event: 'content_block_delta',
      data: {
        type: 'content_block_delta',
        index: this.contentBlockIndex,
        delta,
      },
    }
  }

  makeContentBlockStop() {
    return {
      event: 'content_block_stop',
      data: {
        type: 'content_block_stop',
        index: this.contentBlockIndex,
      },
    }
  }

  makeMessageDelta(stopReason) {
    return {
      event: 'message_delta',
      data: {
        type: 'message_delta',
        delta: {
          stop_reason: stopReason,
          stop_sequence: null,
        },
        usage: {
          output_tokens: this.outputTokens,
        },
      },
    }
  }

  makeMessageStop() {
    return {
      event: 'message_stop',
      data: { type: 'message_stop' },
    }
  }
}

// --- HTTP request handler ---

async function handleRequest(req, res) {
  // Only handle POST /v1/messages
  if (req.method === 'POST' && (req.url === '/v1/messages' || req.url === '/v1/messages/')) {
    await handleMessages(req, res)
  } else if (req.method === 'GET' && (req.url === '/health' || req.url === '/')) {
    res.writeHead(200, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify({ status: 'ok', proxy: 'glm-proxy', model: GLM_MODEL }))
  } else {
    res.writeHead(404, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify({ type: 'error', error: { type: 'not_found', message: `Not found: ${req.method} ${req.url}` } }))
  }
}

async function handleMessages(req, res) {
  let body = ''
  for await (const chunk of req) {
    body += chunk
  }

  let anthropicBody
  try {
    anthropicBody = JSON.parse(body)
  } catch (e) {
    sendAnthropicError(res, 400, 'invalid_request_error', `Invalid JSON: ${e.message}`)
    return
  }

  const originalModel = anthropicBody.model || GLM_MODEL
  const openaiBody = convertRequest(anthropicBody)
  const isStreaming = openaiBody.stream

  const targetUrl = `${GLM_BASE_URL}/chat/completions`
  console.log(`[glm-proxy] ${isStreaming ? 'Stream' : 'Request'} -> ${openaiBody.model} (${openaiBody.messages.length} msgs${openaiBody.tools ? `, ${openaiBody.tools.length} tools` : ''})`)

  try {
    const fetchRes = await fetch(targetUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${GLM_API_KEY}`,
      },
      body: JSON.stringify(openaiBody),
    })

    if (!fetchRes.ok) {
      const errorText = await fetchRes.text()
      console.error(`[glm-proxy] GLM API error ${fetchRes.status}: ${errorText.slice(0, 200)}`)
      let errorData
      try {
        errorData = JSON.parse(errorText)
      } catch {
        errorData = { error: { message: errorText } }
      }
      const errMsg = errorData.error?.message || errorData.message || errorText
      const errType = fetchRes.status === 401 ? 'authentication_error'
        : fetchRes.status === 403 ? 'permission_error'
        : fetchRes.status === 429 ? 'rate_limit_error'
        : fetchRes.status >= 500 ? 'api_error'
        : 'invalid_request_error'
      sendAnthropicError(res, fetchRes.status, errType, errMsg)
      return
    }

    if (isStreaming) {
      await handleStreamingResponse(fetchRes, res, originalModel)
    } else {
      const responseText = await fetchRes.text()
      let openaiResponse
      try {
        openaiResponse = JSON.parse(responseText)
      } catch (e) {
        sendAnthropicError(res, 500, 'api_error', `Invalid GLM response: ${e.message}`)
        return
      }
      const anthropicResponse = convertNonStreamingResponse(openaiResponse, originalModel)
      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify(anthropicResponse))
      console.log(`[glm-proxy] Response: ${anthropicResponse.stop_reason} (${anthropicResponse.content.length} blocks)`)
    }
  } catch (e) {
    console.error(`[glm-proxy] Connection error:`, e.message)
    sendAnthropicError(res, 500, 'api_error', `GLM API connection error: ${e.message}`)
  }
}

async function handleStreamingResponse(fetchRes, res, originalModel) {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    'Connection': 'keep-alive',
  })

  const converter = new StreamConverter(originalModel)
  const decoder = new TextDecoder()
  let buffer = ''

  try {
    const reader = fetchRes.body.getReader()

    while (true) {
      const { done, value } = await reader.read()
      if (done) break

      buffer += decoder.decode(value, { stream: true })
      const lines = buffer.split('\n')
      buffer = lines.pop() || '' // Keep incomplete line in buffer

      for (const line of lines) {
        const trimmed = line.trim()
        if (!trimmed || trimmed.startsWith(':')) continue // Skip empty and comments
        if (!trimmed.startsWith('data: ')) continue

        const data = trimmed.slice(6)
        if (data === '[DONE]') {
          // Stream finished - finalize if needed
          const finalEvents = converter.finalize()
          for (const evt of finalEvents) {
            sendSSE(res, evt.event, evt.data)
          }
          continue
        }

        let chunk
        try {
          chunk = JSON.parse(data)
        } catch (e) {
          console.error(`[glm-proxy] Failed to parse SSE data: ${data.slice(0, 100)}`)
          continue
        }

        const events = converter.convertChunk(chunk)
        for (const evt of events) {
          sendSSE(res, evt.event, evt.data)
        }
      }
    }
  } catch (e) {
    console.error(`[glm-proxy] Stream error:`, e.message)
    const finalEvents = converter.finalize()
    for (const evt of finalEvents) {
      sendSSE(res, evt.event, evt.data)
    }
  }

  res.end()
}

function sendSSE(res, event, data) {
  res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
}

function sendAnthropicError(res, statusCode, errorType, message) {
  res.writeHead(statusCode, { 'Content-Type': 'application/json' })
  res.end(JSON.stringify({
    type: 'error',
    error: { type: errorType, message },
  }))
}

// --- Start server ---

const server = http.createServer(handleRequest)

server.listen(PORT, () => {
  console.log(`[glm-proxy] Listening on http://localhost:${PORT}`)
  console.log(`[glm-proxy] GLM endpoint: ${GLM_BASE_URL}`)
  console.log(`[glm-proxy] Model: ${GLM_MODEL}`)
  console.log(`[glm-proxy] API key: ${GLM_API_KEY ? '***' + GLM_API_KEY.slice(-4) : '(not set)'}`)
  console.log(`[glm-proxy] Ready to accept Anthropic-format requests`)
})

server.on('error', (e) => {
  if (e.code === 'EADDRINUSE') {
    console.error(`[glm-proxy] Port ${PORT} already in use. Set PROXY_PORT to use a different port.`)
  } else {
    console.error(`[glm-proxy] Server error:`, e)
  }
  process.exit(1)
})

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\n[glm-proxy] Shutting down...')
  server.close(() => process.exit(0))
})
process.on('SIGTERM', () => {
  server.close(() => process.exit(0))
})
