'use client'

import { useEffect, useRef, useState } from 'react'
import {
  Activity, Hash, DollarSign, Cpu, CheckSquare,
  Terminal, ChevronRight, Circle,
} from 'lucide-react'
import { cn, formatTokens, formatCost } from '@/lib/utils'
import type { TokenUsage, TodoItem } from '@nim-code/shared'

// ── Log entry type ─────────────────────────────────────────────────────────────
export interface LogEntry {
  id: string
  time: string
  type: 'info' | 'success' | 'warning' | 'error' | 'system' | 'muted'
  message: string
}

interface AgentStatusPanelProps {
  isStreaming: boolean
  usage: TokenUsage
  costUsd: number
  model: string
  todos: TodoItem[]
  logEntries: LogEntry[]
  sessionId: string | null
}

export function AgentStatusPanel({
  isStreaming,
  usage,
  costUsd,
  model,
  todos,
  logEntries,
  sessionId,
}: AgentStatusPanelProps) {
  const logRef   = useRef<HTMLDivElement>(null)
  const [tab, setTab] = useState<'log' | 'tasks'>('log')

  // Auto-scroll telemetry log
  useEffect(() => {
    if (logRef.current && tab === 'log') {
      logRef.current.scrollTop = logRef.current.scrollHeight
    }
  }, [logEntries, tab])

  const shortModel = model.split('/').pop()?.replace(/-instruct.*$/, '').slice(0, 18) ?? model
  const completedTodos = todos.filter(t => t.status === 'completed').length
  const activeTodos    = todos.filter(t => t.status === 'in_progress').length
  const pendingTodos   = todos.filter(t => t.status === 'pending').length
  const agentStatus    = isStreaming ? 'ACTIVE' : sessionId ? 'STANDBY' : 'IDLE'

  return (
    <div className="flex flex-col h-full w-full overflow-hidden">

      {/* ── Panel header ────────────────────────────────────────────────────── */}
      <div
        className="shrink-0 flex items-center gap-2 px-4 py-3"
        style={{ borderBottom: '1px solid var(--nova-border)' }}
      >
        <Activity className="h-3.5 w-3.5 text-[var(--cyan)]" />
        <span className="text-[11px] font-bold tracking-[0.2em] text-[var(--nova-text-2)] uppercase flex-1">
          Agent Telemetry
        </span>
        {/* Live indicator */}
        {isStreaming && (
          <div className="flex items-center gap-1.5">
            <span
              className="w-1.5 h-1.5 rounded-full status-dot-processing"
              style={{ animation: 'novaPulseDot 0.7s ease-in-out infinite' }}
            />
            <span className="text-[9px] font-bold tracking-[0.12em] text-[var(--cyan)]">LIVE</span>
          </div>
        )}
      </div>

      {/* ── Status card ─────────────────────────────────────────────────────── */}
      <div className="shrink-0 p-3" style={{ borderBottom: '1px solid var(--nova-border)' }}>
        {/* Status row */}
        <div className="flex items-center gap-2 mb-3">
          <span
            className={cn(
              'w-2 h-2 rounded-full',
              isStreaming    ? 'status-dot-processing' : '',
              sessionId && !isStreaming ? 'status-dot-online' : '',
              !sessionId && !isStreaming ? 'status-dot-idle' : '',
            )}
            style={isStreaming ? { animation: 'novaPulseDot 0.8s ease-in-out infinite' } : undefined}
          />
          <span className={cn(
            'text-[11px] font-bold tracking-[0.12em]',
            isStreaming ? 'text-[var(--cyan)]' : sessionId ? 'text-[var(--nvidia)]' : 'text-[var(--nova-text-3)]',
          )}>
            {agentStatus}
          </span>
        </div>

        {/* Metrics grid */}
        <div className="grid grid-cols-2 gap-2">
          <MetricTile
            icon={<Hash className="h-3 w-3" />}
            label="TOKENS"
            value={formatTokens(usage.totalTokens)}
            color="var(--cyan)"
          />
          <MetricTile
            icon={<DollarSign className="h-3 w-3" />}
            label="COST"
            value={formatCost(costUsd)}
            color="var(--nvidia)"
          />
          <MetricTile
            icon={<Cpu className="h-3 w-3" />}
            label="MODEL"
            value={shortModel}
            color="var(--nova-text-2)"
            mono
          />
          <MetricTile
            icon={<CheckSquare className="h-3 w-3" />}
            label="TASKS"
            value={`${completedTodos}/${todos.length}`}
            color={activeTodos > 0 ? 'var(--cyan)' : 'var(--nova-text-2)'}
          />
        </div>
      </div>

      {/* ── Tab switcher ────────────────────────────────────────────────────── */}
      <div
        className="shrink-0 flex gap-0"
        style={{ borderBottom: '1px solid var(--nova-border)' }}
      >
        {([['log', 'TELEMETRY', <Terminal key="t" className="h-3 w-3" />], ['tasks', `OPS (${todos.length})`, <CheckSquare key="c" className="h-3 w-3" />]] as const).map(([id, label, icon]) => (
          <button
            key={id}
            onClick={() => setTab(id as 'log' | 'tasks')}
            className={cn(
              'flex-1 flex items-center justify-center gap-1.5 py-2.5 text-[10px] font-bold tracking-[0.1em] transition-all',
              tab === id
                ? 'text-[var(--nova-text)] border-b-2 border-[var(--nvidia)]'
                : 'text-[var(--nova-text-3)] hover:text-[var(--nova-text-2)] border-b-2 border-transparent',
            )}
          >
            {icon}
            {label}
          </button>
        ))}
      </div>

      {/* ── Content area ────────────────────────────────────────────────────── */}
      {tab === 'log' ? (
        <div
          ref={logRef}
          className="flex-1 nova-scroll p-3 telemetry-log"
        >
          {logEntries.length === 0 ? (
            <div className="log-muted flex items-center gap-2 py-1">
              <ChevronRight className="h-3 w-3 shrink-0" />
              <span>Awaiting input…</span>
              <span className="cursor-blink">█</span>
            </div>
          ) : (
            logEntries.map(entry => (
              <div key={entry.id} className={cn('flex items-start gap-2 py-0.5 leading-relaxed', `log-${entry.type}`)}>
                <span className="log-muted shrink-0 tabular-nums">{entry.time}</span>
                <span className="break-words min-w-0">{entry.message}</span>
              </div>
            ))
          )}
          {/* Blinking cursor at end of log */}
          <div className="log-muted flex items-center gap-1 mt-1">
            <ChevronRight className="h-3 w-3 shrink-0" />
            <span className="cursor-blink">█</span>
          </div>
        </div>
      ) : (
        <div className="flex-1 nova-scroll p-3">
          {todos.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-center">
              <CheckSquare className="h-7 w-7 text-[var(--nova-text-3)] mb-2" />
              <p className="text-[11px] text-[var(--nova-text-3)]">No operations assigned</p>
              <p className="text-[10px] text-[var(--nova-text-3)] opacity-60 mt-1">
                The agent will create tasks as it works
              </p>
            </div>
          ) : (
            <div className="space-y-1.5">
              {todos.map(todo => (
                <TaskRow key={todo.id} todo={todo} />
              ))}
            </div>
          )}

          {todos.length > 0 && (
            <div
              className="flex items-center justify-between pt-3 mt-3 text-[10px] font-mono"
              style={{ borderTop: '1px solid var(--nova-border)' }}
            >
              <span style={{ color: 'var(--nvidia)' }}>{completedTodos} done</span>
              <span style={{ color: 'var(--cyan)' }}>{activeTodos} active</span>
              <span style={{ color: 'var(--nova-text-3)' }}>{pendingTodos} queued</span>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

/* ── Metric tile ─────────────────────────────────────────────────────────────── */
function MetricTile({ icon, label, value, color, mono = false }: {
  icon: React.ReactNode
  label: string
  value: string
  color: string
  mono?: boolean
}) {
  return (
    <div
      className="flex items-center gap-2 p-2.5 rounded-lg"
      style={{ background: 'var(--nova-card)', border: '1px solid var(--nova-border)' }}
    >
      <span style={{ color }} className="shrink-0">{icon}</span>
      <div className="min-w-0 flex-1">
        <div className="text-[8px] font-bold tracking-[0.15em] text-[var(--nova-text-3)] uppercase mb-0.5">
          {label}
        </div>
        <div
          className={cn('text-[11px] font-bold truncate', mono && 'font-mono')}
          style={{ color }}
        >
          {value}
        </div>
      </div>
    </div>
  )
}

/* ── Task row ─────────────────────────────────────────────────────────────────── */
function TaskRow({ todo }: { todo: TodoItem }) {
  const isActive    = todo.status === 'in_progress'
  const isCompleted = todo.status === 'completed'

  return (
    <div
      className={cn(
        'flex items-start gap-2.5 p-2.5 rounded-lg border transition-all',
        isActive
          ? 'border-[rgba(34,211,238,0.2)] bg-[rgba(34,211,238,0.05)]'
          : isCompleted
            ? 'border-transparent bg-transparent opacity-50'
            : 'border-[var(--nova-border)] bg-[var(--nova-card)]',
      )}
    >
      {/* Status indicator */}
      <div className="mt-0.5 shrink-0">
        <Circle
          className={cn(
            'h-2.5 w-2.5',
            isActive
              ? 'fill-[var(--cyan)] text-[var(--cyan)]'
              : isCompleted
                ? 'fill-[var(--nvidia)] text-[var(--nvidia)]'
                : 'fill-transparent text-[var(--nova-border-2)]',
          )}
          style={isActive ? { animation: 'novaPulseDot 1s ease-in-out infinite' } : undefined}
        />
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        <div className={cn(
          'text-[11px] leading-snug',
          isActive    ? 'text-[var(--cyan)]' :
          isCompleted ? 'text-[var(--nova-text-3)] line-through' :
          'text-[var(--nova-text)]',
        )}>
          {todo.content}
        </div>
        <div className={cn(
          'text-[9px] font-bold tracking-[0.1em] mt-0.5',
          isActive    ? 'text-[rgba(34,211,238,0.6)]' :
          isCompleted ? 'text-[var(--nova-text-3)]' :
          'text-[var(--nova-text-3)]',
        )}>
          {todo.status.replace('_', ' ').toUpperCase()}
        </div>
      </div>
    </div>
  )
}
