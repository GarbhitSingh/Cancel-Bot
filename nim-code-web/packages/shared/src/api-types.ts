/**
 * HTTP request / response shapes for all API routes.
 */

import type { TokenUsage } from './sse-events'

// ── POST /api/chat ────────────────────────────────────────────────────────────

export interface ChatRequest {
  sessionId?: string          // omit to create a new session
  message: string             // user message text
  model?: string              // NIM model ID override
  workingDir?: string         // filesystem working directory
  attachments?: Attachment[]  // optional file/image attachments
}

export interface Attachment {
  type: 'file' | 'image'
  name: string
  content: string             // base64 for images, text for files
  mimeType?: string
}

// ── POST /api/sessions/:id/permission ─────────────────────────────────────────

export interface PermissionDecisionRequest {
  requestId: string
  decision: 'allow_once' | 'allow_always' | 'deny'
}

export interface PermissionDecisionResponse {
  ok: boolean
}

// ── GET /api/sessions ─────────────────────────────────────────────────────────

export interface SessionSummary {
  id: string
  title: string
  model: string
  workingDir: string
  createdAt: number
  updatedAt: number
  messageCount: number
  totalTokens: number
  totalCostUsd: number
}

export interface SessionListResponse {
  sessions: SessionSummary[]
}

// ── GET /api/sessions/:id ─────────────────────────────────────────────────────

export interface SessionMessage {
  id: string
  type: 'user' | 'assistant' | 'tool_result' | 'system'
  content: string
  toolCalls?: StoredToolCall[]
  toolCallId?: string
  isError?: boolean
  model?: string
  usage?: TokenUsage
  createdAt: number
}

export interface StoredToolCall {
  id: string
  name: string
  input: Record<string, unknown>
  output?: unknown
  isError?: boolean
  durationMs?: number
}

export interface SessionDetailResponse {
  id: string
  title: string
  model: string
  workingDir: string
  createdAt: number
  updatedAt: number
  messages: SessionMessage[]
  totalUsage: TokenUsage
  totalCostUsd: number
}

// ── GET /api/models ───────────────────────────────────────────────────────────

export interface ModelInfo {
  id: string
  displayName: string
  tier: 'ultra' | 'super' | 'reasoning' | 'mini'
  supportsToolCalling: boolean
  supportsVision: boolean
  supportsThinking: boolean
  contextWindow: number
  maxOutputTokens: number
  costPer1MInput: number
  costPer1MOutput: number
  isDefault?: boolean
  tags?: string[]
}

export interface ModelsResponse {
  models: ModelInfo[]
  defaultModel: string
}

// ── GET /api/files ────────────────────────────────────────────────────────────

export interface FileEntry {
  name: string
  path: string
  type: 'file' | 'directory'
  size?: number
  modifiedAt?: number
  children?: FileEntry[]
}

export interface FileTreeResponse {
  tree: FileEntry[]
  root: string
}
