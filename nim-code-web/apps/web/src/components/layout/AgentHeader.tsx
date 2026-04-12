'use client'

import { PanelLeft, PanelRight, Zap } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { TodoItem } from '@nim-code/shared'

interface AgentHeaderProps {
  isStreaming: boolean
  missionsOpen: boolean
  telemetryOpen: boolean
  onToggleMissions: () => void
  onToggleTelemetry: () => void
  model: string
  todos: TodoItem[]
  sessionId: string | null
  totalTokens: number
  costUsd: number
}

export function AgentHeader({
  isStreaming,
  missionsOpen,
  telemetryOpen,
  onToggleMissions,
  onToggleTelemetry,
  model,
  todos,
  sessionId,
  totalTokens,
  costUsd,
}: AgentHeaderProps) {
  // Short model name — take last segment, strip version suffixes for cleanliness
  const shortModel = (() => {
    const raw = model.split('/').pop() ?? model
    // Truncate at first "-v" or "-instruct" for display
    return raw.replace(/-v\d+.*$/, '').replace(/-instruct.*$/, '').slice(0, 24)
  })()

  const activeTodos  = todos.filter(t => t.status === 'in_progress').length
  const agentStatus  = isStreaming ? 'processing' : sessionId ? 'online' : 'idle'

  return (
    <header
      className="relative z-30 flex items-center gap-3 px-3 shrink-0"
      style={{
        height: '52px',
        background: 'var(--nova-surface)',
        borderBottom: '1px solid var(--nova-border)',
      }}
    >
      {/* ── Left: Missions toggle + Logo ──────────────────────────────────── */}
      <div className="flex items-center gap-2 min-w-0 shrink-0">
        <button
          onClick={onToggleMissions}
          title="Toggle Missions"
          className={cn(
            'flex items-center justify-center w-8 h-8 rounded-lg transition-all duration-150',
            missionsOpen
              ? 'text-[var(--nvidia)] bg-[rgba(118,185,0,0.1)]'
              : 'text-[var(--nova-text-2)] hover:text-[var(--nova-text)] hover:bg-white/5',
          )}
        >
          <PanelLeft className="h-4 w-4" />
        </button>

        {/* Logo mark */}
        <div className="flex items-center gap-2 select-none">
          <div
            className="flex items-center justify-center w-7 h-7 rounded-lg ring-pulse-green"
            style={{ background: 'rgba(118,185,0,0.12)', border: '1px solid rgba(118,185,0,0.3)' }}
          >
            {/* NOVA hexagon SVG mark */}
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
              <polygon
                points="7,1 12.2,4 12.2,10 7,13 1.8,10 1.8,4"
                stroke="#76B900"
                strokeWidth="1.5"
                fill="rgba(118,185,0,0.15)"
              />
              <circle cx="7" cy="7" r="1.8" fill="#76B900" />
            </svg>
          </div>
          <div className="leading-none">
            <div className="text-[13px] font-bold tracking-[0.08em] text-[var(--nova-text)]">NOVA</div>
            <div className="text-[9px] font-semibold tracking-[0.2em] text-[var(--nova-text-3)] uppercase">
              Mission Control
            </div>
          </div>
        </div>
      </div>

      {/* ── Center: Status readout ─────────────────────────────────────────── */}
      <div className="flex-1 flex items-center justify-center min-w-0 gap-3">
        {/* Status dot + label */}
        <div className="flex items-center gap-2 shrink-0">
          <span
            className={cn(
              'w-2 h-2 rounded-full shrink-0',
              agentStatus === 'processing' ? 'status-dot-processing' : '',
              agentStatus === 'online'     ? 'status-dot-online' : '',
              agentStatus === 'idle'       ? 'status-dot-idle' : '',
            )}
            style={agentStatus === 'processing' ? { animation: 'novaPulseDot 0.8s ease-in-out infinite' } : undefined}
          />
          <span className="text-[11px] font-semibold tracking-[0.1em] text-[var(--nova-text-2)] uppercase hidden sm:block">
            {agentStatus === 'processing' ? 'ACTIVE' : agentStatus === 'online' ? 'STANDBY' : 'IDLE'}
          </span>
        </div>

        {/* Divider */}
        <div className="w-px h-4 bg-[var(--nova-border)] hidden sm:block shrink-0" />

        {/* Model chip */}
        <div
          className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-lg shrink-0 max-w-[200px]"
          style={{ background: 'var(--nova-card)', border: '1px solid var(--nova-border)' }}
        >
          <span className="text-[10px] font-medium text-[var(--nova-text-2)] truncate font-mono">
            {shortModel}
          </span>
        </div>

        {/* Task counter — shows during active tasks */}
        {activeTodos > 0 && (
          <>
            <div className="w-px h-4 bg-[var(--nova-border)] shrink-0" />
            <div className="flex items-center gap-1.5 shrink-0">
              <Zap className="h-3 w-3 text-[var(--cyan)]" />
              <span className="badge badge-cyan text-[10px]">{activeTodos} ACTIVE</span>
            </div>
          </>
        )}

        {/* Streaming indicator */}
        {isStreaming && (
          <>
            <div className="w-px h-4 bg-[var(--nova-border)] hidden sm:block shrink-0" />
            <div className="hidden sm:flex items-center gap-2 shrink-0">
              {/* Animated inference bars */}
              <div className="flex gap-px items-end h-3.5">
                {[3, 5, 7, 4, 6].map((h, i) => (
                  <div
                    key={i}
                    className="w-1 rounded-sm bg-[var(--cyan)]"
                    style={{
                      height: `${h}px`,
                      animation: `novaSpin ${0.6 + i * 0.1}s ease-in-out infinite alternate`,
                      animationName: 'novaRingPulse',
                    }}
                  />
                ))}
              </div>
              <span className="text-[10px] font-bold tracking-[0.12em] text-[var(--cyan)]">INFERRING</span>
            </div>
          </>
        )}

        {/* Token / cost readout (desktop only) */}
        {totalTokens > 0 && (
          <div className="hidden xl:flex items-center gap-3 ml-auto shrink-0">
            <span className="text-[10px] text-[var(--nova-text-3)] font-mono">
              {totalTokens.toLocaleString()} tok
            </span>
            {costUsd > 0 && (
              <span className="text-[10px] text-[var(--nvidia)] font-mono">
                ${costUsd < 0.01 ? costUsd.toFixed(4) : costUsd.toFixed(3)}
              </span>
            )}
          </div>
        )}
      </div>

      {/* ── Right: Telemetry toggle ────────────────────────────────────────── */}
      <div className="flex items-center gap-1 shrink-0">
        <button
          onClick={onToggleTelemetry}
          title="Toggle Agent Telemetry"
          className={cn(
            'flex items-center justify-center w-8 h-8 rounded-lg transition-all duration-150',
            telemetryOpen
              ? 'text-[var(--cyan)] bg-[rgba(34,211,238,0.1)]'
              : 'text-[var(--nova-text-2)] hover:text-[var(--nova-text)] hover:bg-white/5',
          )}
        >
          <PanelRight className="h-4 w-4" />
        </button>
      </div>
    </header>
  )
}
