/**
 * Server-Sent Event types streamed from /api/chat to the browser.
 * Every event the browser receives is one of these shapes.
 */

// ── Text streaming ────────────────────────────────────────────────────────────

export interface TextDeltaEvent {
  type: 'text_delta'
  content: string
}

// ── Tool use lifecycle ────────────────────────────────────────────────────────

export interface ToolCallStartEvent {
  type: 'tool_call_start'
  toolCallId: string
  toolName: string
  input: Record<string, unknown>
}

export interface ToolCallProgressEvent {
  type: 'tool_call_progress'
  toolCallId: string
  toolName: string
  message: string
}

export interface ToolCallResultEvent {
  type: 'tool_call_result'
  toolCallId: string
  toolName: string
  output: unknown
  isError: boolean
  durationMs: number
}

// ── Permission requests ───────────────────────────────────────────────────────

export type PermissionRisk = 'low' | 'medium' | 'high' | 'critical'

export interface PermissionRequestEvent {
  type: 'permission_request'
  requestId: string
  toolName: string
  input: Record<string, unknown>
  description: string       // human-readable action description
  risk: PermissionRisk
  command?: string          // for bash tool: the actual command
  filePath?: string         // for file tools: the file path
}

// ── Agent / thinking ─────────────────────────────────────────────────────────

export interface ThinkingDeltaEvent {
  type: 'thinking_delta'
  content: string
}

export interface AgentSpawnedEvent {
  type: 'agent_spawned'
  agentId: string
  agentName?: string
  model: string
  purpose: string
}

export interface AgentDoneEvent {
  type: 'agent_done'
  agentId: string
  summary: string
}

// ── Session lifecycle ─────────────────────────────────────────────────────────

export interface TurnStartEvent {
  type: 'turn_start'
  sessionId: string
  model: string
  turnNumber: number
}

export interface TurnDoneEvent {
  type: 'turn_done'
  sessionId: string
  usage: TokenUsage
  cost: CostInfo
  durationMs: number
}

export interface CompactionEvent {
  type: 'compaction'
  messageCount: number   // how many messages were summarised
  summary: string
}

export interface ErrorEvent {
  type: 'error'
  code: string
  message: string
  retryable: boolean
}

export interface DoneEvent {
  type: 'done'
  sessionId: string
}

// ── Plan mode ────────────────────────────────────────────────────────────────

export interface PlanModeEnteredEvent {
  type: 'plan_mode_entered'
}

export interface PlanModeExitedEvent {
  type: 'plan_mode_exited'
  approved: boolean
}

// ── Todo tracking ─────────────────────────────────────────────────────────────

export interface TodoUpdatedEvent {
  type: 'todo_updated'
  todos: TodoItem[]
}

// ── Union ─────────────────────────────────────────────────────────────────────

export type AppSSEEvent =
  | TextDeltaEvent
  | ToolCallStartEvent
  | ToolCallProgressEvent
  | ToolCallResultEvent
  | PermissionRequestEvent
  | ThinkingDeltaEvent
  | AgentSpawnedEvent
  | AgentDoneEvent
  | TurnStartEvent
  | TurnDoneEvent
  | CompactionEvent
  | ErrorEvent
  | DoneEvent
  | PlanModeEnteredEvent
  | PlanModeExitedEvent
  | TodoUpdatedEvent

// ── Supporting types ──────────────────────────────────────────────────────────

export interface TokenUsage {
  promptTokens: number
  completionTokens: number
  totalTokens: number
}

export interface CostInfo {
  inputCostUsd: number
  outputCostUsd: number
  totalCostUsd: number
}

export interface TodoItem {
  id: string
  content: string
  status: 'pending' | 'in_progress' | 'completed'
  priority?: 'low' | 'medium' | 'high'
}
