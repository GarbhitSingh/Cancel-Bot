import type OpenAI from 'openai'
import type { TokenUsage } from '@nim-code/shared'

// ── Internal streaming state ─────────────────────────────────────────────────

interface PendingToolCall {
  index: number
  id: string
  name: string
  argumentsAccumulated: string
}

// ── Output event types from the stream parser ─────────────────────────────────

export interface StreamTextDelta {
  type: 'text_delta'
  content: string
}

export interface StreamThinkingDelta {
  type: 'thinking_delta'
  content: string
}

export interface StreamToolCallStart {
  type: 'tool_call_start'
  index: number
  id: string
  name: string
}

export interface StreamToolCallArgsDelta {
  type: 'tool_call_args_delta'
  index: number
  id: string
  delta: string
}

export interface StreamToolCallComplete {
  type: 'tool_call_complete'
  id: string
  name: string
  arguments: Record<string, unknown>  // parsed JSON
  rawArguments: string
}

export interface StreamDone {
  type: 'done'
  finishReason: 'stop' | 'tool_calls' | 'length' | 'content_filter' | string
  usage: TokenUsage
  allToolCalls: StreamToolCallComplete[]
  fullText: string
}

export type StreamEvent =
  | StreamTextDelta
  | StreamThinkingDelta
  | StreamToolCallStart
  | StreamToolCallArgsDelta
  | StreamToolCallComplete
  | StreamDone

/**
 * Parse the OpenAI-format SSE stream from NVIDIA NIM.
 *
 * Handles:
 * - Text content deltas
 * - Thinking / reasoning content (for models like kimi-k2-thinking)
 * - Tool call streaming (id + name in first chunk, arguments in subsequent chunks)
 * - Usage accumulation
 */
export async function* parseNIMStream(
  stream: AsyncIterable<OpenAI.Chat.Completions.ChatCompletionChunk>,
): AsyncGenerator<StreamEvent> {
  const pendingCalls: Map<number, PendingToolCall> = new Map()
  let fullText = ''
  let finishReason = 'stop'
  let usage: TokenUsage = { promptTokens: 0, completionTokens: 0, totalTokens: 0 }

  for await (const chunk of stream) {
    // Update usage if present
    if (chunk.usage) {
      usage = {
        promptTokens: chunk.usage.prompt_tokens,
        completionTokens: chunk.usage.completion_tokens,
        totalTokens: chunk.usage.total_tokens,
      }
    }

    const choice = chunk.choices[0]
    if (!choice) continue

    const delta = choice.delta

    // ── Finish reason ──────────────────────────────────────────────────────
    if (choice.finish_reason) {
      finishReason = choice.finish_reason
    }

    // ── Text content ──────────────────────────────────────────────────────
    if (delta.content) {
      fullText += delta.content
      yield { type: 'text_delta', content: delta.content }
    }

    // ── Reasoning / thinking content (kimi-k2-thinking, qwq models) ───────
    const reasoning = (delta as Record<string, unknown>)['reasoning_content'] as string | null
    if (reasoning) {
      yield { type: 'thinking_delta', content: reasoning }
    }

    // ── Tool calls ─────────────────────────────────────────────────────────
    if (delta.tool_calls) {
      for (const tc of delta.tool_calls) {
        const idx = tc.index ?? 0

        if (tc.id && tc.function?.name) {
          // First chunk for this tool call — has id and name
          const pending: PendingToolCall = {
            index: idx,
            id: tc.id,
            name: tc.function.name,
            argumentsAccumulated: tc.function.arguments ?? '',
          }
          pendingCalls.set(idx, pending)

          yield {
            type: 'tool_call_start',
            index: idx,
            id: tc.id,
            name: tc.function.name,
          }

          // Some models send first args chunk together with id+name
          if (tc.function.arguments) {
            yield {
              type: 'tool_call_args_delta',
              index: idx,
              id: tc.id,
              delta: tc.function.arguments,
            }
          }
        } else if (tc.function?.arguments) {
          // Subsequent argument chunks
          const pending = pendingCalls.get(idx)
          if (pending) {
            pending.argumentsAccumulated += tc.function.arguments
            yield {
              type: 'tool_call_args_delta',
              index: idx,
              id: pending.id,
              delta: tc.function.arguments,
            }
          }
        }
      }
    }
  }

  // ── Emit completed tool calls ──────────────────────────────────────────────
  const completedToolCalls: StreamToolCallComplete[] = []

  for (const [, pending] of pendingCalls) {
    let parsed: Record<string, unknown> = {}
    try {
      parsed = JSON.parse(pending.argumentsAccumulated || '{}') as Record<string, unknown>
    } catch {
      parsed = { _raw: pending.argumentsAccumulated }
    }

    const completed: StreamToolCallComplete = {
      type: 'tool_call_complete',
      id: pending.id,
      name: pending.name,
      arguments: parsed,
      rawArguments: pending.argumentsAccumulated,
    }
    completedToolCalls.push(completed)
    yield completed
  }

  // ── Done event ─────────────────────────────────────────────────────────────
  yield {
    type: 'done',
    finishReason,
    usage,
    allToolCalls: completedToolCalls,
    fullText,
  }
}
