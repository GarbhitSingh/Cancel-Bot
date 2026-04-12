import type { ZodSchema } from 'zod'
import type { AppSSEEvent, TodoItem } from '@nim-code/shared'

// ── Permission types ──────────────────────────────────────────────────────────

export type PermissionRisk = 'low' | 'medium' | 'high' | 'critical'

export interface PermissionResult {
  allowed: boolean
  reason?: string
  risk?: PermissionRisk
  alwaysAllow?: boolean
}

// ── Tool result ───────────────────────────────────────────────────────────────

export interface ToolResultSuccess<T = string> {
  type: 'success'
  output: T
  /** Human-readable summary shown in the UI pill */
  summary?: string
}

export interface ToolResultError {
  type: 'error'
  error: string
  /** Whether this error should be shown to the model as recoverable */
  recoverable?: boolean
}

export type ToolResult<T = string> = ToolResultSuccess<T> | ToolResultError

// ── Tool execution context ────────────────────────────────────────────────────

export interface ToolUseContext {
  /** Filesystem working directory for all relative paths */
  workingDir: string

  /** All tools available in the current session */
  tools: Tool[]

  /** Session identifier */
  sessionId: string

  /** Abort controller — tool should check this and cancel on abort */
  abortController: AbortController

  /** Full message history up to this point */
  messages: InternalMessage[]

  /**
   * Emit an SSE event to the browser.
   * Tools use this instead of the original Ink render methods.
   */
  emitEvent: (event: AppSSEEvent) => void

  /**
   * Request user permission for a potentially risky action.
   * Resolves with the user's decision.
   * Returns 'allowed' immediately if permissions mode is bypass/auto.
   */
  requestPermission: (opts: PermissionRequestOpts) => Promise<PermissionDecision>

  /**
   * Permission mode for the current session.
   */
  permissionMode: PermissionMode

  /**
   * The ID of the tool call currently being executed.
   */
  currentToolCallId: string

  /**
   * Update the session todo list (used by TodoWriteTool).
   */
  setTodos?: (todos: TodoItem[]) => void

  /**
   * For sub-agents spawned by AgentTool.
   */
  agentId?: string
  parentSessionId?: string
}

export type PermissionMode = 'ask' | 'auto' | 'bypass'

export interface PermissionRequestOpts {
  toolName: string
  description: string
  risk: PermissionRisk
  command?: string
  filePath?: string
  input: Record<string, unknown>
}

export interface PermissionDecision {
  granted: boolean
  permanent: boolean  // if true, save as permanent rule
}

// ── Internal message types ────────────────────────────────────────────────────

export interface UserMessage {
  type: 'user'
  content: string
  attachments?: Array<{ mimeType: string; data: string; name: string }>
  id?: string
  createdAt?: number
}

export interface AssistantMessage {
  type: 'assistant'
  content: string | null
  toolCalls?: ToolCall[]
  model?: string
  usage?: { promptTokens: number; completionTokens: number; totalTokens: number }
  id?: string
  createdAt?: number
}

export interface ToolResultMessage {
  type: 'tool_result'
  toolCallId: string
  toolName: string
  content: string
  isError: boolean
  durationMs?: number
  id?: string
  createdAt?: number
}

export interface SystemMessage {
  type: 'system'
  content: string
  subtype?: 'compact_boundary' | 'error' | 'info'
  id?: string
  createdAt?: number
}

export type InternalMessage = UserMessage | AssistantMessage | ToolResultMessage | SystemMessage

export interface ToolCall {
  id: string
  name: string
  input: Record<string, unknown>
}

// ── Tool interface ────────────────────────────────────────────────────────────

export interface Tool<
  TInput extends Record<string, unknown> = Record<string, unknown>,
  TOutput = string,
> {
  // ── Identity ────────────────────────────────────────────────────────────

  /** Unique tool name sent to the model */
  name: string

  /** Short description of what this tool does (shown in model picker + system prompt) */
  readonly synopsis: string

  /** Emoji or icon identifier for UI pill display */
  icon?: string

  /** Category for grouping in settings UI */
  category?: 'filesystem' | 'shell' | 'web' | 'agent' | 'code' | 'utility' | 'mcp'

  // ── Schema ─────────────────────────────────────────────────────────────

  /** Zod schema for validating and typing input */
  inputSchema: ZodSchema<TInput>

  // ── Core ────────────────────────────────────────────────────────────────

  /**
   * Execute the tool. Must respect abortController in context.
   * Use context.emitEvent() for progress updates (replaces Ink's renderToolUseProgressMessage).
   */
  call(input: TInput, context: ToolUseContext): Promise<ToolResult<TOutput>>

  /**
   * The text included in the system prompt for this tool.
   * Only included if the tool is enabled.
   */
  prompt(): string

  /**
   * Human-readable description of an invocation, shown in the UI.
   * E.g. "Reading src/main.ts (lines 1-100)"
   */
  describeInvocation(input: TInput): string

  // ── Permissions ─────────────────────────────────────────────────────────

  /** Check if this input is allowed. Returns reason + risk level. */
  checkPermissions(input: TInput, context: ToolUseContext): Promise<PermissionResult>

  /** True if this tool never modifies state — safe to auto-approve */
  isReadOnly(input: TInput): boolean

  /** True if this could cause data loss or hard-to-reverse changes */
  isDestructive(input: TInput): boolean

  /**
   * True if multiple instances of this tool can run at the same time safely.
   * Used for parallel tool execution.
   */
  isConcurrencySafe(input: TInput): boolean

  // ── Configuration ────────────────────────────────────────────────────────

  /** Max characters in a tool result before truncation */
  maxResultSizeChars: number

  /**
   * Whether this tool is available in the current context.
   * E.g. some tools are only enabled when git is available.
   */
  isEnabled(context: Omit<ToolUseContext, 'currentToolCallId'>): boolean | Promise<boolean>
}

// ── Tool builder helper ───────────────────────────────────────────────────────

/**
 * Build a tool with safe defaults for optional fields.
 * Ported from original buildTool() in src/Tool.ts.
 */
export function buildTool<
  TInput extends Record<string, unknown>,
  TOutput = string,
>(def: Omit<Tool<TInput, TOutput>, 'isReadOnly' | 'isDestructive' | 'isConcurrencySafe' | 'isEnabled' | 'maxResultSizeChars' | 'checkPermissions'> & {
  isReadOnly?: (input: TInput) => boolean
  isDestructive?: (input: TInput) => boolean
  isConcurrencySafe?: (input: TInput) => boolean
  isEnabled?: Tool<TInput, TOutput>['isEnabled']
  maxResultSizeChars?: number
  checkPermissions?: Tool<TInput, TOutput>['checkPermissions']
}): Tool<TInput, TOutput> {
  return {
    isReadOnly: () => false,
    isDestructive: () => false,
    isConcurrencySafe: () => false,
    isEnabled: () => true,
    maxResultSizeChars: 200_000,
    checkPermissions: async () => ({ allowed: true }),
    ...def,
  }
}
