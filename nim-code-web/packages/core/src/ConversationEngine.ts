import { randomUUID } from 'node:crypto'
import OpenAI from 'openai'
import type { AppSSEEvent, TokenUsage, CostInfo } from '@nim-code/shared'
import {
  getNIMClient,
  parseNIMStream,
  messagesToOpenAI,
  toolsToNIMSchemas,
  resolveModel,
  calculateCost,
  getDefaultModel,
} from '@nim-code/nim-sdk'
import type {
  Tool,
  ToolUseContext,
  InternalMessage,
  AssistantMessage,
  ToolResultMessage,
  PermissionMode,
  PermissionDecision,
  PermissionRequestOpts,
} from './Tool'
import { SessionStorage } from './session/storage'
import { SYSTEM_PROMPT, COMPACT_SYSTEM_PROMPT } from './constants/prompts'
import { getAllTools } from './tools'
import type { TodoItem } from '@nim-code/shared'

// ── Config ────────────────────────────────────────────────────────────────────

export interface EngineConfig {
  /** NIM model key or full model ID */
  model?: string
  /** Filesystem working directory */
  workingDir?: string
  /** Max conversation turns before stopping */
  maxTurns?: number
  /** Permission mode */
  permissionMode?: PermissionMode
  /** Custom system prompt appended after default */
  appendSystemPrompt?: string
  /** Pre-loaded NIM client (injectable for testing) */
  nimClient?: OpenAI
}

// ── Engine ────────────────────────────────────────────────────────────────────

export class ConversationEngine {
  readonly sessionId: string
  private messages: InternalMessage[] = []
  private totalUsage: TokenUsage = { promptTokens: 0, completionTokens: 0, totalTokens: 0 }
  private totalCostUsd = 0
  private turnCount = 0
  private todos: TodoItem[] = []
  private permissionResolvers = new Map<string, (d: PermissionDecision) => void>()
  private model: ReturnType<typeof resolveModel>
  private tools: Tool[]

  private constructor(
    sessionId: string,
    private config: EngineConfig,
  ) {
    this.sessionId = sessionId
    this.model = resolveModel(config.model ?? getDefaultModel().id)
    this.tools = getAllTools()
  }

  // ── Factory ───────────────────────────────────────────────────────────────

  /** Create a brand-new session */
  static create(config: EngineConfig = {}): ConversationEngine {
    const model = resolveModel(config.model ?? getDefaultModel().id)
    const sessionId = SessionStorage.create({
      model: model.id,
      workingDir: config.workingDir ?? process.cwd(),
    })
    return new ConversationEngine(sessionId, config)
  }

  /** Resume an existing session from the database */
  static async resume(sessionId: string, config: EngineConfig = {}): Promise<ConversationEngine> {
    const stored = SessionStorage.load(sessionId)
    if (!stored) throw new Error(`Session not found: ${sessionId}`)

    const engine = new ConversationEngine(sessionId, {
      workingDir: stored.workingDir,
      model: stored.model,
      ...config,
    })
    engine.messages = stored.messages
    engine.totalUsage = stored.totalUsage
    engine.totalCostUsd = stored.totalCostUsd
    engine.model = resolveModel(config.model ?? stored.model)
    return engine
  }

  // ── Permission resolution (called from browser via /api/permission) ────────

  resolvePermission(requestId: string, decision: PermissionDecision): void {
    const resolver = this.permissionResolvers.get(requestId)
    if (resolver) {
      resolver(decision)
      this.permissionResolvers.delete(requestId)
    }
  }

  // ── Main entry point ──────────────────────────────────────────────────────

  /**
   * Submit a user message and get an async generator of SSE events.
   * The generator emits everything: text tokens, tool calls, results, usage, done.
   */
  async *submitMessage(
    userInput: string,
  ): AsyncGenerator<AppSSEEvent> {
    // Append user message to history
    const userMessage: InternalMessage = { type: 'user', content: userInput, id: randomUUID(), createdAt: Date.now() }
    this.messages.push(userMessage)
    SessionStorage.appendMessage(this.sessionId, userMessage)

    // Auto-title the session from first message
    if (this.messages.filter(m => m.type === 'user').length === 1) {
      const title = userInput.slice(0, 80).replace(/\n/g, ' ')
      SessionStorage.updateTitle(this.sessionId, title)
    }

    this.turnCount++
    const maxTurns = this.config.maxTurns ?? 100

    // ── Turn loop ──────────────────────────────────────────────────────────
    yield { type: 'turn_start', sessionId: this.sessionId, model: this.model.id, turnNumber: this.turnCount }

    let loopCount = 0
    while (loopCount < maxTurns) {
      loopCount++

      // Auto-compact if context is getting large
      if (this.shouldCompact()) {
        yield* this.compact()
      }

      // Build request
      const systemPrompt = this.buildSystemPrompt()
      const openAIMessages = messagesToOpenAI(this.messages)
      const enabledTools = this.tools.filter(t => {
        const ctx = this.makeToolUseContext('dummy', () => {})
        const enabled = t.isEnabled(ctx)
        return typeof enabled === 'boolean' ? enabled : true
      })
      const toolSchemas = toolsToNIMSchemas(enabledTools.map(t => ({
        name: t.name,
        description: t.synopsis,
        inputSchema: t.inputSchema,
      })))

      // Call NIM API
      const client = this.config.nimClient ?? getNIMClient()
      let stream: AsyncIterable<OpenAI.Chat.Completions.ChatCompletionChunk>
      try {
        stream = await client.chat.completions.create({
          model: this.model.id,
          messages: [
            { role: 'system', content: systemPrompt },
            ...openAIMessages,
          ],
          ...(this.model.supportsToolCalling ? {
            tools: toolSchemas,
            tool_choice: 'auto' as const,
          } : {}),
          stream: true,
          max_tokens: this.model.maxOutputTokens,
          temperature: 0.2,
        }) as AsyncIterable<OpenAI.Chat.Completions.ChatCompletionChunk>
      } catch (err: unknown) {
        const e = err as { message?: string; status?: number }
        yield {
          type: 'error',
          code: String(e.status ?? 'API_ERROR'),
          message: `NIM API error: ${e.message}`,
          retryable: e.status === 429 || e.status === 503,
        }
        return
      }

      // Parse stream
      let assistantText = ''
      let finishReason = 'stop'
      let usage: TokenUsage = { promptTokens: 0, completionTokens: 0, totalTokens: 0 }
      const completedToolCalls: Array<{ id: string; name: string; input: Record<string, unknown> }> = []

      for await (const event of parseNIMStream(stream)) {
        switch (event.type) {
          case 'text_delta':
            assistantText += event.content
            yield { type: 'text_delta', content: event.content }
            break

          case 'thinking_delta':
            yield { type: 'thinking_delta', content: event.content }
            break

          case 'tool_call_start':
            // UI can show the tool call pill immediately
            break

          case 'tool_call_args_delta':
            // Args still streaming — browser can show live args if desired
            break

          case 'tool_call_complete':
            completedToolCalls.push({
              id: event.id,
              name: event.name,
              input: event.arguments,
            })
            break

          case 'done':
            finishReason = event.finishReason
            usage = event.usage
            break
        }
      }

      // Save assistant message to history
      const assistantMsg: AssistantMessage = {
        type: 'assistant',
        content: assistantText || null,
        ...(completedToolCalls.length > 0 ? { toolCalls: completedToolCalls } : {}),
        model: this.model.id,
        usage,
        id: randomUUID(),
        createdAt: Date.now(),
      }
      this.messages.push(assistantMsg)
      SessionStorage.appendMessage(this.sessionId, assistantMsg)

      // Accumulate usage + cost
      this.accumulateUsage(usage)
      const cost = calculateCost(this.model, usage)
      this.totalCostUsd += cost

      // If no tool calls — we're done
      if (completedToolCalls.length === 0 || finishReason === 'stop') {
        const costInfo: CostInfo = {
          inputCostUsd: (usage.promptTokens / 1_000_000) * this.model.costPer1MInput,
          outputCostUsd: (usage.completionTokens / 1_000_000) * this.model.costPer1MOutput,
          totalCostUsd: cost,
        }
        yield {
          type: 'turn_done',
          sessionId: this.sessionId,
          usage: this.totalUsage,
          cost: costInfo,
          durationMs: 0,
        }
        break
      }

      // ── Execute tool calls ───────────────────────────────────────────────
      // We support concurrent execution for concurrency-safe tools
      const toolResultMessages: ToolResultMessage[] = []

      // Group: safe ones can run in parallel, unsafe ones run sequentially
      const concurrentCalls = completedToolCalls.filter(tc => {
        const tool = this.tools.find(t => t.name === tc.name)
        return tool?.isConcurrencySafe(tc.input) ?? false
      })
      const sequentialCalls = completedToolCalls.filter(tc => {
        const tool = this.tools.find(t => t.name === tc.name)
        return !(tool?.isConcurrencySafe(tc.input) ?? false)
      })

      // Emit start events then execute
      for (const tc of completedToolCalls) {
        yield {
          type: 'tool_call_start',
          toolCallId: tc.id,
          toolName: tc.name,
          input: tc.input,
        }
      }

      // Run concurrent calls in parallel
      const concurrentResults = await Promise.all(
        concurrentCalls.map(tc => this.executeSingleToolCall(tc, (e) => { void e }))
      )

      // Run sequential calls one by one, streaming events via generator
      const sequentialResults: ToolResultMessage[] = []
      const pendingEvents: AppSSEEvent[] = []

      for (const tc of sequentialCalls) {
        const result = await this.executeSingleToolCall(tc, (e) => pendingEvents.push(e))
        sequentialResults.push(result)
      }

      // Yield all pending events
      for (const e of pendingEvents) yield e

      // Combine all results
      for (const tc of completedToolCalls) {
        const result =
          concurrentResults.find(r => r.toolCallId === tc.id) ??
          sequentialResults.find(r => r.toolCallId === tc.id)

        if (result) {
          toolResultMessages.push(result)
          yield {
            type: 'tool_call_result',
            toolCallId: result.toolCallId,
            toolName: result.toolName,
            output: result.content,
            isError: result.isError,
            durationMs: result.durationMs ?? 0,
          }
          // Save to history
          this.messages.push(result)
          SessionStorage.appendMessage(this.sessionId, result)
        }
      }

      // Persist updated usage
      SessionStorage.updateUsage(this.sessionId, usage, cost)

      // Continue loop — model will respond to tool results
    }

    // Persist final todos state
    if (this.todos.length > 0) {
      yield { type: 'todo_updated', todos: this.todos }
    }

    yield { type: 'done', sessionId: this.sessionId }
  }

  // ── Single tool call execution ────────────────────────────────────────────

  private async executeSingleToolCall(
    tc: { id: string; name: string; input: Record<string, unknown> },
    emitEvent: (e: AppSSEEvent) => void,
  ): Promise<ToolResultMessage> {
    const startTime = Date.now()
    const tool = this.tools.find(t => t.name === tc.name)

    if (!tool) {
      return {
        type: 'tool_result',
        toolCallId: tc.id,
        toolName: tc.name,
        content: `Unknown tool: ${tc.name}`,
        isError: true,
        durationMs: 0,
        id: randomUUID(),
        createdAt: Date.now(),
      }
    }

    const context = this.makeToolUseContext(tc.id, emitEvent)

    try {
      // Validate input
      const parsed = tool.inputSchema.safeParse(tc.input)
      if (!parsed.success) {
        return {
          type: 'tool_result',
          toolCallId: tc.id,
          toolName: tc.name,
          content: `Invalid input: ${parsed.error.message}`,
          isError: true,
          durationMs: Date.now() - startTime,
          id: randomUUID(),
          createdAt: Date.now(),
        }
      }

      // Check permissions
      const permResult = await tool.checkPermissions(parsed.data, context)
      if (!permResult.allowed) {
        return {
          type: 'tool_result',
          toolCallId: tc.id,
          toolName: tc.name,
          content: `Permission denied: ${permResult.reason ?? 'User denied this action'}`,
          isError: true,
          durationMs: Date.now() - startTime,
          id: randomUUID(),
          createdAt: Date.now(),
        }
      }

      // Execute
      const result = await tool.call(parsed.data, context)
      const duration = Date.now() - startTime

      const content = result.type === 'success'
        ? (typeof result.output === 'string' ? result.output : JSON.stringify(result.output, null, 2))
        : result.error

      const truncated = content.length > tool.maxResultSizeChars
        ? content.slice(0, tool.maxResultSizeChars) + '\n\n[Output truncated]'
        : content

      return {
        type: 'tool_result',
        toolCallId: tc.id,
        toolName: tc.name,
        content: truncated,
        isError: result.type === 'error',
        durationMs: duration,
        id: randomUUID(),
        createdAt: Date.now(),
      }
    } catch (err: unknown) {
      const e = err as { message?: string }
      return {
        type: 'tool_result',
        toolCallId: tc.id,
        toolName: tc.name,
        content: `Tool execution error: ${e.message}`,
        isError: true,
        durationMs: Date.now() - startTime,
        id: randomUUID(),
        createdAt: Date.now(),
      }
    }
  }

  // ── Tool context factory ──────────────────────────────────────────────────

  private makeToolUseContext(
    toolCallId: string,
    emitEvent: (e: AppSSEEvent) => void,
  ): ToolUseContext {
    return {
      workingDir: this.config.workingDir ?? process.cwd(),
      tools: this.tools,
      sessionId: this.sessionId,
      abortController: new AbortController(),
      messages: this.messages,
      emitEvent,
      permissionMode: this.config.permissionMode ?? 'ask',
      currentToolCallId: toolCallId,
      requestPermission: (opts: PermissionRequestOpts) => this.requestPermission(opts, emitEvent),
      setTodos: (todos: TodoItem[]) => { this.todos = todos },
    }
  }

  // ── Permission request ────────────────────────────────────────────────────

  private requestPermission(
    opts: PermissionRequestOpts,
    emitEvent: (e: AppSSEEvent) => void,
  ): Promise<PermissionDecision> {
    const mode = this.config.permissionMode ?? 'ask'

    // Bypass mode — always allow
    if (mode === 'bypass') {
      return Promise.resolve({ granted: true, permanent: false })
    }

    // Auto mode — allow non-destructive, ask for risky
    if (mode === 'auto' && (opts.risk === 'low' || opts.risk === 'medium')) {
      return Promise.resolve({ granted: true, permanent: false })
    }

    // Ask mode — emit event to browser and wait for response
    const requestId = randomUUID()

    return new Promise<PermissionDecision>((resolve) => {
      this.permissionResolvers.set(requestId, resolve)
      emitEvent({
        type: 'permission_request',
        requestId,
        toolName: opts.toolName,
        input: opts.input,
        description: opts.description,
        risk: opts.risk,
        ...(opts.command !== undefined ? { command: opts.command } : {}),
        ...(opts.filePath !== undefined ? { filePath: opts.filePath } : {}),
      })
    })
  }

  // ── Auto-compact ──────────────────────────────────────────────────────────

  private shouldCompact(): boolean {
    // Rough estimate: ~4 chars per token, compact at 75% of context window
    const estimatedTokens = this.messages.reduce((sum, m) => {
      const content = m.type === 'user' ? m.content
        : m.type === 'assistant' ? (m.content ?? '') + JSON.stringify(m.toolCalls ?? [])
        : m.type === 'tool_result' ? m.content
        : ''
      return sum + Math.ceil(content.length / 4)
    }, 0)

    const limit = this.model.contextWindow * 0.75
    return estimatedTokens > limit
  }

  private async *compact(): AsyncGenerator<AppSSEEvent> {
    if (this.messages.length < 4) return

    const summaryIndex = Math.floor(this.messages.length * 0.7)
    const messagesToSummarise = this.messages.slice(0, summaryIndex)

    yield {
      type: 'compaction',
      messageCount: messagesToSummarise.length,
      summary: 'Compacting conversation history…',
    }

    // Use a smaller/faster model for summarisation
    try {
      const client = this.config.nimClient ?? getNIMClient()
      const response = await client.chat.completions.create({
        model: 'meta/llama-3.3-70b-instruct', // fast model for compaction
        messages: [
          { role: 'system', content: COMPACT_SYSTEM_PROMPT },
          {
            role: 'user',
            content: 'Summarise the following conversation:\n\n' +
              messagesToSummarise.map(m => {
                if (m.type === 'user') return `User: ${m.content}`
                if (m.type === 'assistant') return `Assistant: ${m.content ?? ''}`
                if (m.type === 'tool_result') return `Tool [${m.toolName}]: ${m.content.slice(0, 500)}`
                return ''
              }).join('\n'),
          },
        ],
        max_tokens: 2048,
        stream: false,
      })

      const summary = response.choices[0]?.message?.content ?? 'Conversation summarised.'
      const summarisedMessages: InternalMessage[] = [
        { type: 'system', content: `[Conversation Summary]\n${summary}`, subtype: 'compact_boundary' },
        ...this.messages.slice(summaryIndex),
      ]

      this.messages = summarisedMessages

      yield {
        type: 'compaction',
        messageCount: messagesToSummarise.length,
        summary,
      }
    } catch {
      // If compaction fails, just drop the oldest messages
      this.messages = this.messages.slice(-20)
    }
  }

  // ── System prompt ─────────────────────────────────────────────────────────

  private buildSystemPrompt(): string {
    const parts = [SYSTEM_PROMPT]

    // Inject tool prompts
    const toolPrompts = this.tools
      .filter(t => {
        const ctx = this.makeToolUseContext('dummy', () => {})
        const enabled = t.isEnabled(ctx)
        return typeof enabled === 'boolean' ? enabled : true
      })
      .map(t => t.prompt())
      .filter(Boolean)

    if (toolPrompts.length > 0) {
      parts.push('\n# Available Tools\n\n' + toolPrompts.join('\n\n'))
    }

    // Dynamic context
    parts.push(`\n# Current Context\n- Working directory: ${this.config.workingDir ?? process.cwd()}`)
    parts.push(`- Date: ${new Date().toISOString().split('T')[0] ?? ''}`)
    parts.push(`- Session ID: ${this.sessionId}`)

    if (this.config.appendSystemPrompt) {
      parts.push('\n# Additional Instructions\n' + this.config.appendSystemPrompt)
    }

    return parts.join('\n')
  }

  // ── Usage tracking ────────────────────────────────────────────────────────

  private accumulateUsage(usage: TokenUsage): void {
    this.totalUsage.promptTokens += usage.promptTokens
    this.totalUsage.completionTokens += usage.completionTokens
    this.totalUsage.totalTokens += usage.totalTokens
  }

  // ── Getters ───────────────────────────────────────────────────────────────

  getMessages(): InternalMessage[] { return this.messages }
  getTotalUsage(): TokenUsage { return this.totalUsage }
  getTotalCost(): number { return this.totalCostUsd }
  getModel(): string { return this.model.id }
}
