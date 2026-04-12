import { zodToJsonSchema } from 'zod-to-json-schema'
import type OpenAI from 'openai'
import type { ZodSchema } from 'zod'

// ── Tool schema conversion ────────────────────────────────────────────────────

export interface ToolDefinition {
  name: string
  description: string
  inputSchema: ZodSchema | Record<string, unknown>  // Zod schema OR raw JSON schema
}

/**
 * Convert a tool definition to OpenAI function tool format for NIM API.
 * Replaces original toolToAPISchema() which used Anthropic BetaToolUnion format.
 */
export function toolToNIMSchema(tool: ToolDefinition): OpenAI.Chat.Completions.ChatCompletionTool {
  let parameters: Record<string, unknown>

  if ('parse' in tool.inputSchema && typeof (tool.inputSchema as ZodSchema).parse === 'function') {
    // Zod schema — convert to JSON Schema
    const jsonSchema = zodToJsonSchema(tool.inputSchema as ZodSchema, {
      name: tool.name,
      $refStrategy: 'none',
    }) as Record<string, unknown>

    // zodToJsonSchema wraps in {$schema, definitions, ...} — extract inner
    const defs = jsonSchema['definitions'] as Record<string, unknown> | undefined
    const inner = (defs?.[tool.name] ?? jsonSchema) as Record<string, unknown>
    const { $schema: _, title: __, definitions: ___, ...params } = inner
    parameters = params
  } else {
    // Raw JSON schema passed directly
    parameters = tool.inputSchema as Record<string, unknown>
  }

  return {
    type: 'function',
    function: {
      name: tool.name,
      description: tool.description,
      parameters,
    },
  }
}

export function toolsToNIMSchemas(
  tools: ToolDefinition[],
): OpenAI.Chat.Completions.ChatCompletionTool[] {
  return tools.map(toolToNIMSchema)
}

// ── Message format conversion ─────────────────────────────────────────────────

export type InternalMessage =
  | { type: 'user'; content: string; attachments?: Array<{ mimeType: string; data: string }> }
  | { type: 'assistant'; content: string | null; toolCalls?: InternalToolCall[] }
  | { type: 'tool_result'; toolCallId: string; content: string; isError?: boolean }
  | { type: 'system'; content: string }

export interface InternalToolCall {
  id: string
  name: string
  input: Record<string, unknown>
}

/**
 * Convert internal message format to OpenAI ChatCompletionMessageParam array.
 * Replaces original messageToParam() which used Anthropic's message format.
 */
export function messagesToOpenAI(
  messages: InternalMessage[],
): OpenAI.Chat.Completions.ChatCompletionMessageParam[] {
  const result: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = []

  for (const msg of messages) {
    switch (msg.type) {
      case 'user': {
        if (msg.attachments?.length) {
          // Vision-capable message with images
          result.push({
            role: 'user',
            content: [
              { type: 'text', text: msg.content },
              ...msg.attachments.map(a => ({
                type: 'image_url' as const,
                image_url: { url: `data:${a.mimeType};base64,${a.data}` },
              })),
            ],
          })
        } else {
          result.push({ role: 'user', content: msg.content })
        }
        break
      }

      case 'assistant': {
        const m: OpenAI.Chat.Completions.ChatCompletionAssistantMessageParam = {
          role: 'assistant',
          content: msg.content ?? null,
        }
        if (msg.toolCalls?.length) {
          m.tool_calls = msg.toolCalls.map(tc => ({
            id: tc.id,
            type: 'function' as const,
            function: {
              name: tc.name,
              arguments: JSON.stringify(tc.input),
            },
          }))
        }
        result.push(m)
        break
      }

      case 'tool_result': {
        result.push({
          role: 'tool',
          tool_call_id: msg.toolCallId,
          content: msg.content,
        })
        break
      }

      case 'system': {
        result.push({ role: 'system', content: msg.content })
        break
      }
    }
  }

  return result
}
