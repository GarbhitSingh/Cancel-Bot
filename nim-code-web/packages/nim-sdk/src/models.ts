import type { ModelInfo } from '@nim-code/shared'

/**
 * All NVIDIA NIM models available in the agent.
 * Only includes models with confirmed tool-calling support (tested live).
 */
export const NIM_MODELS: Record<string, ModelInfo> = {
  // ── Tier: Ultra ─────────────────────────────────────────────────────────────

  'nemotron-ultra': {
    id: 'nvidia/llama-3.1-nemotron-ultra-253b-v1',
    displayName: 'Nemotron Ultra 253B',
    tier: 'ultra',
    supportsToolCalling: true,
    supportsVision: false,
    supportsThinking: false,
    contextWindow: 128_000,
    maxOutputTokens: 4_096,
    costPer1MInput: 0.35,
    costPer1MOutput: 1.40,
    isDefault: true,
    tags: ['flagship', 'agentic', 'tool-calling'],
  },

  'qwen3-coder': {
    id: 'qwen/qwen3-coder-480b-a35b-instruct',
    displayName: 'Qwen3 Coder 480B',
    tier: 'ultra',
    supportsToolCalling: true,
    supportsVision: false,
    supportsThinking: false,
    contextWindow: 131_072,
    maxOutputTokens: 8_192,
    costPer1MInput: 0.60,
    costPer1MOutput: 2.40,
    tags: ['code', 'tool-calling'],
  },

  'mistral-large': {
    id: 'mistralai/mistral-large-3-675b-instruct-2512',
    displayName: 'Mistral Large 3 675B',
    tier: 'ultra',
    supportsToolCalling: true,
    supportsVision: false,
    supportsThinking: false,
    contextWindow: 128_000,
    maxOutputTokens: 4_096,
    costPer1MInput: 0.40,
    costPer1MOutput: 1.60,
    tags: ['balanced', 'tool-calling'],
  },

  // ── Tier: Super ─────────────────────────────────────────────────────────────

  'nemotron-super': {
    id: 'nvidia/llama-3.3-nemotron-super-49b-v1',
    displayName: 'Nemotron Super 49B',
    tier: 'super',
    supportsToolCalling: true,
    supportsVision: false,
    supportsThinking: false,
    contextWindow: 128_000,
    maxOutputTokens: 4_096,
    costPer1MInput: 0.20,
    costPer1MOutput: 0.80,
    tags: ['fast', 'balanced', 'tool-calling'],
  },

  'llama-405b': {
    id: 'meta/llama-3.1-405b-instruct',
    displayName: 'Llama 3.1 405B',
    tier: 'super',
    supportsToolCalling: true,
    supportsVision: false,
    supportsThinking: false,
    contextWindow: 131_072,
    maxOutputTokens: 4_096,
    costPer1MInput: 0.20,
    costPer1MOutput: 0.80,
    tags: ['large-context', 'tool-calling'],
  },

  'kimi-k2-thinking': {
    id: 'moonshotai/kimi-k2-thinking',
    displayName: 'Kimi K2 Thinking',
    tier: 'super',
    supportsToolCalling: true,
    supportsVision: false,
    supportsThinking: true,
    contextWindow: 131_072,
    maxOutputTokens: 8_192,
    costPer1MInput: 0.30,
    costPer1MOutput: 1.20,
    tags: ['thinking', 'reasoning', 'tool-calling'],
  },

  // ── Tier: Mini ───────────────────────────────────────────────────────────────

  'llama-70b': {
    id: 'meta/llama-3.3-70b-instruct',
    displayName: 'Llama 3.3 70B',
    tier: 'mini',
    supportsToolCalling: true,
    supportsVision: false,
    supportsThinking: false,
    contextWindow: 131_072,
    maxOutputTokens: 4_096,
    costPer1MInput: 0.04,
    costPer1MOutput: 0.16,
    tags: ['fast', 'cheap', 'tool-calling'],
  },

  // ── Tier: Reasoning (no tool-calling — used for think steps only) ───────────

  'qwq-32b': {
    id: 'qwen/qwq-32b',
    displayName: 'QwQ 32B Reasoning',
    tier: 'reasoning',
    supportsToolCalling: false,
    supportsVision: false,
    supportsThinking: true,
    contextWindow: 32_768,
    maxOutputTokens: 8_192,
    costPer1MInput: 0.15,
    costPer1MOutput: 0.60,
    tags: ['reasoning', 'thinking', 'no-tools'],
  },
}

export const DEFAULT_MODEL_KEY = 'nemotron-ultra'
export const DEFAULT_FAST_MODEL_KEY = 'nemotron-super'
export const DEFAULT_CODE_MODEL_KEY = 'qwen3-coder'
export const DEFAULT_AGENT_MODEL_KEY = 'nemotron-super'

/**
 * Resolve a model key or full model ID to its ModelInfo.
 * Accepts either the short key ("nemotron-ultra") or the full NIM model ID.
 */
export function resolveModel(keyOrId: string): ModelInfo {
  // Try short key first
  if (keyOrId in NIM_MODELS) {
    return NIM_MODELS[keyOrId]!
  }
  // Try full NIM model ID
  const found = Object.values(NIM_MODELS).find(m => m.id === keyOrId)
  if (found) return found
  // Fallback to default
  console.warn(`Unknown model "${keyOrId}", falling back to default`)
  return NIM_MODELS[DEFAULT_MODEL_KEY]!
}

export function getDefaultModel(): ModelInfo {
  return NIM_MODELS[DEFAULT_MODEL_KEY]!
}

export function getToolCapableModels(): ModelInfo[] {
  return Object.values(NIM_MODELS).filter(m => m.supportsToolCalling)
}

export function getAllModels(): ModelInfo[] {
  return Object.values(NIM_MODELS)
}

export function calculateCost(
  model: ModelInfo,
  usage: { promptTokens: number; completionTokens: number },
): number {
  const inputCost = (usage.promptTokens / 1_000_000) * model.costPer1MInput
  const outputCost = (usage.completionTokens / 1_000_000) * model.costPer1MOutput
  return inputCost + outputCost
}
