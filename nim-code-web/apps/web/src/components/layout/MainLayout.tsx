'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { AgentHeader } from './AgentHeader'
import { SessionSidebar } from './SessionSidebar'
import { AgentStatusPanel, type LogEntry } from './AgentStatusPanel'
import { ChatWindow } from '@/components/chat/ChatWindow'
import { TaskInput } from '@/components/chat/TaskInput'
import { PermissionDialog } from '@/components/chat/PermissionDialog'
import { MobileBottomNav } from './BottomNav'
import { useChat } from '@/hooks/useChat'
import { useChatStore } from '@/store/chatStore'
import { cn } from '@/lib/utils'

// ── Log helpers ────────────────────────────────────────────────────────────────
let _logId = 0
function makeLog(type: LogEntry['type'], message: string): LogEntry {
  return { id: String(++_logId), time: new Date().toTimeString().slice(0, 8), type, message }
}

export function MainLayout() {
  // Drawer state — mobile uses fixed overlays, desktop uses inline panels
  const [missionsOpen, setMissionsOpen]   = useState(false)
  const [telemetryOpen, setTelemetryOpen] = useState(false)

  // Log entries for the telemetry panel
  const [logEntries, setLogEntries] = useState<LogEntry[]>([
    makeLog('system',  'NOVA Mission Control initialised'),
    makeLog('success', 'NVIDIA NIM API endpoint connected'),
    makeLog('info',    'Awaiting mission input…'),
  ])

  const addLog = useCallback((type: LogEntry['type'], message: string) => {
    setLogEntries(prev => [...prev.slice(-299), makeLog(type, message)])
  }, [])

  const {
    messages, isStreaming, error, pendingPermissions, sessionId,
    totalUsage, sessionCostUsd, model, todos,
    sendMessage, stopStreaming, resolvePermission,
  } = useChat()

  const store = useChatStore()
  const prevStreaming = useRef(false)
  const prevMsgCount = useRef(0)

  // Default model on first load
  useEffect(() => {
    fetch('/api/models')
      .then(r => r.json())
      .then((d: { defaultModel: string }) => { if (!store.sessionId) store.setModel(d.defaultModel) })
      .catch(() => null)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Open telemetry panel by default on desktop
  useEffect(() => {
    if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
      setTelemetryOpen(true)
    }
  }, [])

  // Log streaming lifecycle
  useEffect(() => {
    if (isStreaming && !prevStreaming.current) {
      addLog('info', `Mission started → ${model.split('/').pop()}`)
    }
    if (!isStreaming && prevStreaming.current) {
      addLog('success', `Turn complete · ${totalUsage.totalTokens.toLocaleString()} tokens`)
    }
    prevStreaming.current = isStreaming
  }, [isStreaming, model, totalUsage.totalTokens, addLog])

  // Log tool calls from new messages
  useEffect(() => {
    const count = messages.length
    if (count > prevMsgCount.current) {
      const msg = messages[count - 1]
      if (msg?.type === 'assistant' && msg.toolCalls?.length) {
        msg.toolCalls.forEach(tc => {
          const status = tc.isError ? 'error' : 'success'
          addLog(status, `${tc.name} → ${tc.status}${tc.durationMs ? ` (${tc.durationMs}ms)` : ''}`)
        })
      }
    }
    prevMsgCount.current = count
  }, [messages, addLog])

  // Log errors
  useEffect(() => {
    if (error) addLog('error', `Error: ${error}`)
  }, [error, addLog])

  // Log active tool calls
  const activeToolCalls = useChatStore(s => s.activeToolCalls)
  const prevToolSize = useRef(0)
  useEffect(() => {
    if (activeToolCalls.size > 0 && activeToolCalls.size !== prevToolSize.current) {
      const names = Array.from(activeToolCalls.values()).map(t => t.name).join(', ')
      addLog('system', `Executing: ${names}`)
    }
    prevToolSize.current = activeToolCalls.size
  }, [activeToolCalls.size, addLog]) // eslint-disable-line react-hooks/exhaustive-deps

  const handleSend = useCallback((message: string) => {
    addLog('info', `Command: ${message.slice(0, 72)}${message.length > 72 ? '…' : ''}`)
    sendMessage(message)
  }, [sendMessage, addLog])

  const handleSelectSession = useCallback((id: string) => {
    store.resetSession()
    store.setSession(id, store.model, store.workingDir)
    addLog('system', `Mission resumed: ${id.slice(0, 8)}…`)
    setMissionsOpen(false)
  }, [store, addLog])

  const handleNewSession = useCallback(() => {
    store.resetSession()
    addLog('system', 'New mission initialised')
    setMissionsOpen(false)
  }, [store, addLog])

  const handleDeleteSession = useCallback((id: string) => {
    if (sessionId === id) store.resetSession()
    addLog('warning', `Mission deleted: ${id.slice(0, 8)}…`)
  }, [sessionId, store, addLog])

  return (
    /*
     * Root: fills the full viewport height.
     * Uses `dvh` via inline style for reliable mobile browser chrome handling.
     * Falls back to 100vh for older browsers.
     */
    <div
      className="flex flex-col overflow-hidden w-screen"
      style={{ height: '100dvh' }}
    >
      {/* ── Header (always visible) ───────────────────────────────────────── */}
      <AgentHeader
        isStreaming={isStreaming}
        missionsOpen={missionsOpen}
        telemetryOpen={telemetryOpen}
        onToggleMissions={() => setMissionsOpen(o => !o)}
        onToggleTelemetry={() => setTelemetryOpen(o => !o)}
        model={model}
        todos={todos}
        sessionId={sessionId}
        totalTokens={totalUsage.totalTokens}
        costUsd={sessionCostUsd}
      />

      {/* ── Body ─────────────────────────────────────────────────────────── */}
      <div className="flex flex-1 min-h-0 relative">

        {/* ── Left panel: MISSIONS ─────────────────────────────────────────
            Desktop (lg+): inline fixed-width panel
            Mobile: fixed overlay drawer                                     */}

        {/* Desktop inline panel */}
        <aside
          className={cn(
            'hidden lg:flex flex-col shrink-0 overflow-hidden',
            'border-r transition-all duration-250',
            'border-[var(--nova-border)]',
            missionsOpen ? 'w-72' : 'w-0',
          )}
          style={{ background: 'var(--nova-surface)' }}
        >
          {/* Prevent content from reflowing — always full width inside */}
          <div className="w-72 h-full overflow-hidden">
            <SessionSidebar
              currentSessionId={sessionId}
              onNewSession={handleNewSession}
              onSelectSession={handleSelectSession}
              onDeleteSession={handleDeleteSession}
            />
          </div>
        </aside>

        {/* Mobile overlay drawer */}
        {missionsOpen && (
          <div className="lg:hidden fixed inset-0 z-50 flex animate-fade-in">
            <div
              className="nova-backdrop absolute inset-0"
              onClick={() => setMissionsOpen(false)}
            />
            <aside
              className="relative z-10 w-80 max-w-[85vw] h-full flex flex-col animate-slide-in-left"
              style={{ background: 'var(--nova-surface)', borderRight: '1px solid var(--nova-border)' }}
            >
              <SessionSidebar
                currentSessionId={sessionId}
                onNewSession={handleNewSession}
                onSelectSession={handleSelectSession}
                onDeleteSession={handleDeleteSession}
              />
            </aside>
          </div>
        )}

        {/* ── Center: COMMAND CHANNEL ───────────────────────────────────── */}
        <main className="flex flex-col flex-1 min-w-0 min-h-0 overflow-hidden">
          {/* Error banner */}
          {error && (
            <div className="mx-3 mt-2 mb-0 px-4 py-2.5 nova-card-red text-sm text-red-400 flex items-center gap-2.5 animate-slide-up">
              <span className="badge badge-red shrink-0">ERROR</span>
              <span className="truncate">{error}</span>
            </div>
          )}

          {/* Chat area — scrollable */}
          <ChatWindow messages={messages} isStreaming={isStreaming} />

          {/* Command input */}
          <TaskInput
            onSend={handleSend}
            onStop={stopStreaming}
            isStreaming={isStreaming}
            disabled={pendingPermissions.length > 0}
            model={model}
            workingDir={store.workingDir}
            onModelChange={m => store.setModel(m)}
            onWorkingDirChange={d => store.setWorkingDir(d)}
          />
        </main>

        {/* ── Right panel: AGENT TELEMETRY ─────────────────────────────────
            Desktop (xl+): inline panel, toggled at lg
            Mobile/tablet: fixed overlay from right                          */}

        {/* Desktop inline panel (visible at lg+, only when telemetryOpen) */}
        <aside
          className={cn(
            'hidden lg:flex flex-col shrink-0 overflow-hidden',
            'border-l transition-all duration-250',
            'border-[var(--nova-border)]',
            telemetryOpen ? 'w-80' : 'w-0',
          )}
          style={{ background: 'var(--nova-surface)' }}
        >
          <div className="w-80 h-full overflow-hidden">
            <AgentStatusPanel
              isStreaming={isStreaming}
              usage={totalUsage}
              costUsd={sessionCostUsd}
              model={model}
              todos={todos}
              logEntries={logEntries}
              sessionId={sessionId}
            />
          </div>
        </aside>

        {/* Mobile overlay drawer (right side) */}
        {telemetryOpen && (
          <div className="lg:hidden fixed inset-0 z-50 flex justify-end animate-fade-in">
            <div
              className="nova-backdrop absolute inset-0"
              onClick={() => setTelemetryOpen(false)}
            />
            <aside
              className="relative z-10 w-80 max-w-[90vw] h-full flex flex-col animate-slide-in-right"
              style={{ background: 'var(--nova-surface)', borderLeft: '1px solid var(--nova-border)' }}
            >
              <AgentStatusPanel
                isStreaming={isStreaming}
                usage={totalUsage}
                costUsd={sessionCostUsd}
                model={model}
                todos={todos}
                logEntries={logEntries}
                sessionId={sessionId}
              />
            </aside>
          </div>
        )}
      </div>

      {/* ── Mobile bottom navigation ──────────────────────────────────────── */}
      <MobileBottomNav
        onOpenMissions={() => setMissionsOpen(true)}
        onOpenTelemetry={() => setTelemetryOpen(true)}
        activeMissionCount={todos.filter(t => t.status === 'in_progress').length}
      />

      {/* ── Permission dialogs (modal, z-[60]) ────────────────────────────── */}
      {pendingPermissions.map(perm => (
        <PermissionDialog
          key={perm.requestId}
          permission={perm}
          onResolve={resolvePermission}
        />
      ))}
    </div>
  )
}
