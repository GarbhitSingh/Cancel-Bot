'use client'

import { create } from 'zustand'
import { immer } from 'zustand/middleware/immer'
import type { AppSSEEvent, TokenUsage, TodoItem } from '@nim-code/shared'

// ── Message types for the UI ──────────────────────────────────────────────────

export interface UIMessage {
  id: string
  type: 'user' | 'assistant' | 'tool_use' | 'system'
  content: string
  model?: string
  createdAt: number

  // For assistant messages that have tool calls
  toolCalls?: UIToolCall[]

  // For system messages
  subtype?: 'error' | 'info' | 'compact'
}

export interface UIToolCall {
  id: string
  name: string
  icon?: string
  input: Record<string, unknown>
  status: 'pending' | 'running' | 'done' | 'error'
  output?: unknown
  isError?: boolean
  durationMs?: number
}

export interface PendingPermission {
  requestId: string
  toolName: string
  description: string
  risk: 'low' | 'medium' | 'high' | 'critical'
  command?: string
  filePath?: string
  input: Record<string, unknown>
}

// ── Store shape ───────────────────────────────────────────────────────────────

interface ChatState {
  // Session
  sessionId: string | null
  model: string
  workingDir: string

  // Messages
  messages: UIMessage[]

  // Streaming state
  isStreaming: boolean
  currentAssistantText: string
  currentThinkingText: string

  // Active tool calls
  activeToolCalls: Map<string, UIToolCall>

  // Permission requests awaiting user decision
  pendingPermissions: PendingPermission[]

  // Usage / cost
  totalUsage: TokenUsage
  sessionCostUsd: number

  // Todos
  todos: TodoItem[]

  // UI state
  error: string | null
}

interface ChatActions {
  setSession(id: string, model: string, workingDir: string): void
  setModel(model: string): void
  setWorkingDir(dir: string): void

  // Message management
  addUserMessage(id: string, content: string): void
  startAssistantMessage(): void
  appendToCurrentAssistant(text: string): void
  appendToCurrentThinking(text: string): void
  finalizeAssistantMessage(model?: string): void

  // Tool call management
  startToolCall(tc: Omit<UIToolCall, 'status'>): void
  finishToolCall(id: string, output: unknown, isError: boolean, durationMs: number): void

  // Permission
  addPermissionRequest(req: PendingPermission): void
  removePermissionRequest(requestId: string): void

  // Usage
  addUsage(usage: TokenUsage, costUsd: number): void

  // Todos
  setTodos(todos: TodoItem[]): void

  // Streaming control
  setStreaming(v: boolean): void
  setError(msg: string | null): void

  // Apply a raw SSE event from the server
  applySSEEvent(event: AppSSEEvent): void

  // Reset
  resetSession(): void
}

let _assistantMessageId = 0

export const useChatStore = create<ChatState & ChatActions>()(
  immer((set) => ({
    // ── Initial state ───────────────────────────────────────────────────────
    sessionId: null,
    model: 'nvidia/llama-3.1-nemotron-ultra-253b-v1',
    workingDir: '/',
    messages: [],
    isStreaming: false,
    currentAssistantText: '',
    currentThinkingText: '',
    activeToolCalls: new Map(),
    pendingPermissions: [],
    totalUsage: { promptTokens: 0, completionTokens: 0, totalTokens: 0 },
    sessionCostUsd: 0,
    todos: [],
    error: null,

    // ── Actions ─────────────────────────────────────────────────────────────

    setSession: (id, model, workingDir) => set(s => {
      s.sessionId = id
      s.model = model
      s.workingDir = workingDir
    }),

    setModel: (model) => set(s => { s.model = model }),
    setWorkingDir: (dir) => set(s => { s.workingDir = dir }),

    addUserMessage: (id, content) => set(s => {
      s.messages.push({ id, type: 'user', content, createdAt: Date.now() })
    }),

    startAssistantMessage: () => set(s => {
      s.currentAssistantText = ''
      s.currentThinkingText = ''
    }),

    appendToCurrentAssistant: (text) => set(s => {
      s.currentAssistantText += text
    }),

    appendToCurrentThinking: (text) => set(s => {
      s.currentThinkingText += text
    }),

    finalizeAssistantMessage: (model) => set(s => {
      if (s.currentAssistantText || s.activeToolCalls.size > 0) {
        const toolCalls = Array.from(s.activeToolCalls.values())
        s.messages.push({
          id: `asst-${++_assistantMessageId}`,
          type: 'assistant',
          content: s.currentAssistantText,
          ...(model !== undefined ? { model } : {}),
          createdAt: Date.now(),
          ...(toolCalls.length > 0 ? { toolCalls } : {}),
        })
      }
      s.currentAssistantText = ''
      s.currentThinkingText = ''
      s.activeToolCalls = new Map()
    }),

    startToolCall: (tc) => set(s => {
      s.activeToolCalls.set(tc.id, { ...tc, status: 'running' })
    }),

    finishToolCall: (id, output, isError, durationMs) => set(s => {
      const tc = s.activeToolCalls.get(id)
      if (tc) {
        tc.status = isError ? 'error' : 'done'
        tc.output = output
        tc.isError = isError
        tc.durationMs = durationMs
      }
    }),

    addPermissionRequest: (req) => set(s => {
      s.pendingPermissions.push(req)
    }),

    removePermissionRequest: (requestId) => set(s => {
      s.pendingPermissions = s.pendingPermissions.filter((p: PendingPermission) => p.requestId !== requestId)
    }),

    addUsage: (usage, costUsd) => set(s => {
      s.totalUsage.promptTokens += usage.promptTokens
      s.totalUsage.completionTokens += usage.completionTokens
      s.totalUsage.totalTokens += usage.totalTokens
      s.sessionCostUsd += costUsd
    }),

    setTodos: (todos) => set(s => { s.todos = todos }),
    setStreaming: (v) => set(s => { s.isStreaming = v }),
    setError: (msg) => set(s => { s.error = msg }),

    // ── SSE event dispatcher ──────────────────────────────────────────────

    applySSEEvent: (event) => set(s => {
      switch (event.type) {
        case 'turn_start':
          s.isStreaming = true
          s.error = null
          s.currentAssistantText = ''
          s.currentThinkingText = ''
          s.activeToolCalls = new Map()
          s.model = event.model
          break

        case 'text_delta':
          s.currentAssistantText += event.content
          break

        case 'thinking_delta':
          s.currentThinkingText += event.content
          break

        case 'tool_call_start':
          s.activeToolCalls.set(event.toolCallId, {
            id: event.toolCallId,
            name: event.toolName,
            input: event.input,
            status: 'running',
          })
          break

        case 'tool_call_result': {
          const tc = s.activeToolCalls.get(event.toolCallId)
          if (tc) {
            tc.status = event.isError ? 'error' : 'done'
            tc.output = event.output
            tc.isError = event.isError
            tc.durationMs = event.durationMs
          }
          break
        }

        case 'permission_request':
          s.pendingPermissions.push({
            requestId: event.requestId,
            toolName: event.toolName,
            description: event.description,
            risk: event.risk,
            ...(event.command !== undefined ? { command: event.command } : {}),
            ...(event.filePath !== undefined ? { filePath: event.filePath } : {}),
            input: event.input,
          })
          break

        case 'turn_done': {
          // Finalize assistant message
          const toolCalls = Array.from(s.activeToolCalls.values())
          if (s.currentAssistantText || toolCalls.length > 0) {
            s.messages.push({
              id: `asst-${++_assistantMessageId}`,
              type: 'assistant',
              content: s.currentAssistantText,
              model: s.model,
              createdAt: Date.now(),
              ...(toolCalls.length > 0 ? { toolCalls } : {}),
            })
          }
          s.currentAssistantText = ''
          s.currentThinkingText = ''
          s.activeToolCalls = new Map()
          s.totalUsage.promptTokens += event.usage.promptTokens
          s.totalUsage.completionTokens += event.usage.completionTokens
          s.totalUsage.totalTokens += event.usage.totalTokens
          s.sessionCostUsd += event.cost.totalCostUsd
          break
        }

        case 'compaction':
          s.messages.push({
            id: `compact-${Date.now()}`,
            type: 'system',
            content: `Context compacted (${event.messageCount} messages summarised)`,
            subtype: 'compact',
            createdAt: Date.now(),
          })
          break

        case 'todo_updated':
          s.todos = event.todos
          break

        case 'error':
          s.error = event.message
          s.isStreaming = false
          break

        case 'done':
          s.isStreaming = false
          s.sessionId = event.sessionId
          break
      }
    }),

    resetSession: () => set(s => {
      s.sessionId = null
      s.messages = []
      s.currentAssistantText = ''
      s.currentThinkingText = ''
      s.activeToolCalls = new Map()
      s.pendingPermissions = []
      s.totalUsage = { promptTokens: 0, completionTokens: 0, totalTokens: 0 }
      s.sessionCostUsd = 0
      s.todos = []
      s.error = null
      s.isStreaming = false
    }),
  })),
)
