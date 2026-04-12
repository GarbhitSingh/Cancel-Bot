import Database from 'better-sqlite3'
import path from 'node:path'
import os from 'node:os'
import fs from 'node:fs'
import { randomUUID } from 'node:crypto'
import type { InternalMessage } from '../Tool'
import type { TokenUsage } from '@nim-code/shared'

// ── Database setup ────────────────────────────────────────────────────────────

const DATA_DIR = path.join(os.homedir(), '.nim-code')
const DB_PATH = path.join(DATA_DIR, 'sessions.db')

let _db: Database.Database | null = null

function getDB(): Database.Database {
  if (_db) return _db

  fs.mkdirSync(DATA_DIR, { recursive: true })

  _db = new Database(DB_PATH)
  _db.pragma('journal_mode = WAL')  // Write-Ahead Logging for concurrency
  _db.pragma('foreign_keys = ON')

  runMigrations(_db)
  return _db
}

function runMigrations(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS sessions (
      id          TEXT PRIMARY KEY,
      title       TEXT NOT NULL DEFAULT 'New Session',
      model       TEXT NOT NULL,
      working_dir TEXT NOT NULL DEFAULT '',
      created_at  INTEGER NOT NULL,
      updated_at  INTEGER NOT NULL,
      total_prompt_tokens     INTEGER NOT NULL DEFAULT 0,
      total_completion_tokens INTEGER NOT NULL DEFAULT 0,
      total_cost_usd          REAL    NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS messages (
      id           TEXT    PRIMARY KEY,
      session_id   TEXT    NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
      sequence     INTEGER NOT NULL,
      type         TEXT    NOT NULL,
      content      TEXT    NOT NULL DEFAULT '',
      tool_calls   TEXT,
      tool_call_id TEXT,
      is_error     INTEGER NOT NULL DEFAULT 0,
      tool_name    TEXT,
      model        TEXT,
      prompt_tokens       INTEGER,
      completion_tokens   INTEGER,
      duration_ms         INTEGER,
      created_at   INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_messages_session
      ON messages(session_id, sequence);

    CREATE TABLE IF NOT EXISTS permissions (
      id         TEXT PRIMARY KEY,
      tool_name  TEXT NOT NULL,
      pattern    TEXT NOT NULL,
      decision   TEXT NOT NULL,
      scope      TEXT NOT NULL DEFAULT 'session',
      session_id TEXT,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS config (
      key   TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `)
}

// ── Session storage API ───────────────────────────────────────────────────────

export interface StoredSession {
  id: string
  title: string
  model: string
  workingDir: string
  createdAt: number
  updatedAt: number
  messages: InternalMessage[]
  totalUsage: TokenUsage
  totalCostUsd: number
}

export interface SessionSummaryRow {
  id: string
  title: string
  model: string
  working_dir: string
  created_at: number
  updated_at: number
  total_prompt_tokens: number
  total_completion_tokens: number
  total_cost_usd: number
  message_count?: number
}

export const SessionStorage = {
  // ── Create ────────────────────────────────────────────────────────────────

  create(opts: { model: string; workingDir?: string; title?: string }): string {
    const db = getDB()
    const id = randomUUID()
    const now = Date.now()

    db.prepare(`
      INSERT INTO sessions (id, title, model, working_dir, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(id, opts.title ?? 'New Session', opts.model, opts.workingDir ?? process.cwd(), now, now)

    return id
  },

  // ── Load ──────────────────────────────────────────────────────────────────

  load(sessionId: string): StoredSession | null {
    const db = getDB()

    const row = db.prepare('SELECT * FROM sessions WHERE id = ?').get(sessionId) as SessionSummaryRow | undefined
    if (!row) return null

    const messageRows = db
      .prepare('SELECT * FROM messages WHERE session_id = ? ORDER BY sequence ASC')
      .all(sessionId) as Array<{
        id: string; type: string; content: string; tool_calls: string | null
        tool_call_id: string | null; is_error: number; tool_name: string | null
        model: string | null; prompt_tokens: number | null; completion_tokens: number | null
        duration_ms: number | null; created_at: number
      }>

    const messages: InternalMessage[] = messageRows.map(r => {
      switch (r.type) {
        case 'user':
          return { type: 'user' as const, content: r.content, id: r.id, createdAt: r.created_at }

        case 'assistant': {
          const toolCallsParsed = r.tool_calls
            ? JSON.parse(r.tool_calls) as Array<{ id: string; name: string; input: Record<string, unknown> }>
            : null
          const hasUsage = r.prompt_tokens != null && r.completion_tokens != null
          return {
            type: 'assistant' as const,
            content: r.content || null,
            ...(toolCallsParsed ? { toolCalls: toolCallsParsed } : {}),
            ...(r.model ? { model: r.model } : {}),
            ...(hasUsage ? {
              usage: {
                promptTokens: r.prompt_tokens!,
                completionTokens: r.completion_tokens!,
                totalTokens: r.prompt_tokens! + r.completion_tokens!,
              },
            } : {}),
            id: r.id,
            createdAt: r.created_at,
          }
        }

        case 'tool_result':
          return {
            type: 'tool_result' as const,
            toolCallId: r.tool_call_id ?? '',
            toolName: r.tool_name ?? '',
            content: r.content,
            isError: r.is_error === 1,
            ...(r.duration_ms != null ? { durationMs: r.duration_ms } : {}),
            id: r.id,
            createdAt: r.created_at,
          }

        default:
          return { type: 'system' as const, content: r.content, id: r.id, createdAt: r.created_at }
      }
    })

    return {
      id: row.id,
      title: row.title,
      model: row.model,
      workingDir: row.working_dir,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      messages,
      totalUsage: {
        promptTokens: row.total_prompt_tokens,
        completionTokens: row.total_completion_tokens,
        totalTokens: row.total_prompt_tokens + row.total_completion_tokens,
      },
      totalCostUsd: row.total_cost_usd,
    }
  },

  // ── Append message ────────────────────────────────────────────────────────

  appendMessage(sessionId: string, msg: InternalMessage & { durationMs?: number }): void {
    const db = getDB()

    const seq = (db.prepare(
      'SELECT COALESCE(MAX(sequence), -1) + 1 AS next FROM messages WHERE session_id = ?',
    ).get(sessionId) as { next: number }).next

    const id = randomUUID()
    const now = Date.now()

    let toolCalls: string | null = null
    let toolCallId: string | null = null
    let toolName: string | null = null
    let isError = 0
    let promptTokens: number | null = null
    let completionTokens: number | null = null
    let durationMs: number | null = null
    let model: string | null = null

    if (msg.type === 'assistant') {
      if (msg.toolCalls?.length) {
        toolCalls = JSON.stringify(msg.toolCalls)
      }
      if (msg.usage) {
        promptTokens = msg.usage.promptTokens
        completionTokens = msg.usage.completionTokens
      }
      model = msg.model ?? null
    } else if (msg.type === 'tool_result') {
      toolCallId = msg.toolCallId
      toolName = msg.toolName
      isError = msg.isError ? 1 : 0
      durationMs = msg.durationMs ?? null
    }

    db.prepare(`
      INSERT INTO messages
        (id, session_id, sequence, type, content, tool_calls, tool_call_id,
         is_error, tool_name, model, prompt_tokens, completion_tokens, duration_ms, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id, sessionId, seq,
      msg.type,
      (msg.type === 'user' || msg.type === 'system') ? msg.content
        : msg.type === 'assistant' ? (msg.content ?? '')
        : msg.type === 'tool_result' ? msg.content
        : '',
      toolCalls, toolCallId, isError, toolName, model,
      promptTokens, completionTokens, durationMs, now,
    )

    db.prepare('UPDATE sessions SET updated_at = ? WHERE id = ?').run(now, sessionId)
  },

  // ── Update usage ─────────────────────────────────────────────────────────

  updateUsage(sessionId: string, usage: TokenUsage, costUsd: number): void {
    const db = getDB()
    db.prepare(`
      UPDATE sessions SET
        total_prompt_tokens     = total_prompt_tokens + ?,
        total_completion_tokens = total_completion_tokens + ?,
        total_cost_usd          = total_cost_usd + ?,
        updated_at              = ?
      WHERE id = ?
    `).run(usage.promptTokens, usage.completionTokens, costUsd, Date.now(), sessionId)
  },

  // ── Update title ──────────────────────────────────────────────────────────

  updateTitle(sessionId: string, title: string): void {
    const db = getDB()
    db.prepare('UPDATE sessions SET title = ?, updated_at = ? WHERE id = ?')
      .run(title.slice(0, 100), Date.now(), sessionId)
  },

  // ── List ──────────────────────────────────────────────────────────────────

  list(limit = 50): Array<SessionSummaryRow & { message_count: number }> {
    const db = getDB()
    return db.prepare(`
      SELECT s.*, COUNT(m.id) as message_count
      FROM sessions s
      LEFT JOIN messages m ON m.session_id = s.id
      GROUP BY s.id
      ORDER BY s.updated_at DESC
      LIMIT ?
    `).all(limit) as Array<SessionSummaryRow & { message_count: number }>
  },

  // ── Delete ────────────────────────────────────────────────────────────────

  delete(sessionId: string): void {
    const db = getDB()
    db.prepare('DELETE FROM sessions WHERE id = ?').run(sessionId)
  },
}
