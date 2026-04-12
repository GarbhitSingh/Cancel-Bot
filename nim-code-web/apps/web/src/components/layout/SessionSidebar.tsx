'use client'

import { useEffect, useState, useCallback } from 'react'
import { Plus, Search, Trash2, Rocket, Clock, X } from 'lucide-react'
import { cn, formatRelativeTime, formatCost } from '@/lib/utils'
import type { SessionListResponse } from '@nim-code/shared'

type SessionSummary = SessionListResponse['sessions'][number]

interface SessionSidebarProps {
  currentSessionId: string | null
  onNewSession: () => void
  onSelectSession: (id: string) => void
  onDeleteSession: (id: string) => void
}

export function SessionSidebar({
  currentSessionId,
  onNewSession,
  onSelectSession,
  onDeleteSession,
}: SessionSidebarProps) {
  const [sessions,  setSessions]  = useState<SessionSummary[]>([])
  const [search,    setSearch]    = useState('')
  const [loading,   setLoading]   = useState(true)
  const [hoveredId, setHoveredId] = useState<string | null>(null)

  const loadSessions = useCallback(async () => {
    try {
      const res  = await fetch('/api/sessions')
      const data = (await res.json()) as SessionListResponse
      setSessions(data.sessions)
    } catch { /* ignore */ }
    finally { setLoading(false) }
  }, [])

  useEffect(() => {
    void loadSessions()
    const id = setInterval(() => void loadSessions(), 30_000)
    return () => clearInterval(id)
  }, [loadSessions])

  useEffect(() => { void loadSessions() }, [currentSessionId, loadSessions])

  const filtered = sessions.filter(s =>
    s.title.toLowerCase().includes(search.toLowerCase()),
  )

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation()
    await fetch(`/api/sessions?id=${id}`, { method: 'DELETE' })
    setSessions(prev => prev.filter(s => s.id !== id))
    onDeleteSession(id)
  }

  const totalCost = sessions.reduce((sum, s) => sum + s.totalCostUsd, 0)

  return (
    <div className="flex flex-col h-full w-full overflow-hidden">
      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <div
        className="shrink-0 px-4 pt-4 pb-3"
        style={{ borderBottom: '1px solid var(--nova-border)' }}
      >
        <div className="flex items-center justify-between mb-3">
          <div>
            <div className="text-[11px] font-bold tracking-[0.2em] text-[var(--nova-text-3)] uppercase">
              Missions
            </div>
            <div className="text-[13px] font-semibold text-[var(--nova-text)] mt-0.5">
              {sessions.length} saved
            </div>
          </div>
          <button
            onClick={onNewSession}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-semibold btn-primary"
          >
            <Plus className="h-3.5 w-3.5" />
            New
          </button>
        </div>

        {/* Search */}
        <div
          className="flex items-center gap-2 px-2.5 py-2 rounded-lg nova-input"
        >
          <Search className="h-3.5 w-3.5 shrink-0 text-[var(--nova-text-3)]" />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search missions…"
            className="flex-1 bg-transparent text-[12px] text-[var(--nova-text)] placeholder:text-[var(--nova-text-3)] focus:outline-none"
          />
          {search && (
            <button onClick={() => setSearch('')}>
              <X className="h-3 w-3 text-[var(--nova-text-3)] hover:text-[var(--nova-text)]" />
            </button>
          )}
        </div>
      </div>

      {/* ── Session list ───────────────────────────────────────────────────── */}
      <div className="flex-1 nova-scroll p-2 space-y-1">
        {loading ? (
          <div className="flex justify-center py-10">
            <div className="flex gap-1.5">
              {[0, 1, 2].map(i => (
                <span
                  key={i}
                  className="h-1.5 w-1.5 rounded-full bg-[var(--nova-border-2)]"
                  style={{ animation: `novaPulseDot 1s ease-in-out ${i * 0.18}s infinite` }}
                />
              ))}
            </div>
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <Rocket className="h-8 w-8 text-[var(--nova-text-3)] mb-3" />
            <p className="text-[12px] font-medium text-[var(--nova-text-3)]">
              {search ? 'No missions match' : 'No missions yet'}
            </p>
            <p className="text-[10px] text-[var(--nova-text-3)] mt-1 opacity-60">
              {search ? 'Try a different search' : 'Start a new mission below'}
            </p>
          </div>
        ) : (
          filtered.map(session => {
            const isActive = session.id === currentSessionId
            return (
              <button
                key={session.id}
                onClick={() => onSelectSession(session.id)}
                onMouseEnter={() => setHoveredId(session.id)}
                onMouseLeave={() => setHoveredId(null)}
                className={cn(
                  'w-full text-left rounded-xl px-3 py-2.5 transition-all duration-120 group',
                  'border',
                  isActive
                    ? 'border-[rgba(118,185,0,0.3)] bg-[rgba(118,185,0,0.07)]'
                    : 'border-transparent hover:border-[var(--nova-border)] hover:bg-[var(--nova-card)]',
                )}
              >
                <div className="flex items-start gap-2.5">
                  {/* Status dot */}
                  <div
                    className={cn(
                      'mt-1 w-1.5 h-1.5 rounded-full shrink-0',
                      isActive ? 'status-dot-online' : 'bg-[var(--nova-border-2)]',
                    )}
                  />

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <div className={cn(
                      'text-[12px] font-medium truncate leading-tight',
                      isActive ? 'text-[var(--nvidia)]' : 'text-[var(--nova-text)]',
                    )}>
                      {session.title}
                    </div>

                    <div className="flex items-center gap-2 mt-1 flex-wrap">
                      <span className="text-[9px] font-mono text-[var(--nova-text-3)] truncate max-w-[90px]">
                        {session.model.split('/').pop()?.replace(/-instruct.*$/, '').slice(0, 16)}
                      </span>
                      <span className="text-[var(--nova-text-3)] text-[9px]">·</span>
                      <span className="flex items-center gap-1 text-[9px] text-[var(--nova-text-3)]">
                        <Clock className="h-2 w-2" />
                        {formatRelativeTime(session.updatedAt)}
                      </span>
                      {session.totalCostUsd > 0 && (
                        <>
                          <span className="text-[var(--nova-text-3)] text-[9px]">·</span>
                          <span className="text-[9px] font-mono" style={{ color: 'var(--nvidia)' }}>
                            {formatCost(session.totalCostUsd)}
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Delete button — hover only */}
                  <button
                    onClick={e => void handleDelete(session.id, e)}
                    className={cn(
                      'shrink-0 p-1 rounded-md transition-all duration-100',
                      'text-[var(--nova-text-3)] hover:text-red-400 hover:bg-red-400/10',
                      hoveredId === session.id ? 'opacity-100' : 'opacity-0',
                    )}
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </button>
            )
          })
        )}
      </div>

      {/* ── Footer stats ───────────────────────────────────────────────────── */}
      <div
        className="shrink-0 px-4 py-3 flex items-center justify-between"
        style={{ borderTop: '1px solid var(--nova-border)' }}
      >
        <span className="text-[10px] text-[var(--nova-text-3)]">
          {sessions.length} mission{sessions.length !== 1 ? 's' : ''}
        </span>
        {totalCost > 0 && (
          <span className="text-[10px] font-mono" style={{ color: 'var(--nvidia)' }}>
            {formatCost(totalCost)} total
          </span>
        )}
      </div>
    </div>
  )
}
