'use client'

import { useState, useRef, useCallback, useEffect } from 'react'
import { cn } from '@/lib/utils'
import { Send, Square, Settings2, ChevronDown, Folder, Cpu } from 'lucide-react'
import type { ModelInfo } from '@nim-code/shared'

interface TaskInputProps {
  onSend: (message: string) => void
  onStop: () => void
  isStreaming: boolean
  disabled?: boolean
  model: string
  workingDir: string
  onModelChange: (model: string) => void
  onWorkingDirChange: (dir: string) => void
}

export function TaskInput({
  onSend, onStop, isStreaming, disabled = false,
  model, workingDir, onModelChange, onWorkingDirChange,
}: TaskInputProps) {
  const [value,      setValue]      = useState('')
  const [models,     setModels]     = useState<ModelInfo[]>([])
  const [configOpen, setConfigOpen] = useState(false)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  // Load available models
  useEffect(() => {
    fetch('/api/models')
      .then(r => r.json())
      .then((d: { models: ModelInfo[] }) => setModels(d.models))
      .catch(() => null)
  }, [])

  // Auto-focus textarea on mount
  useEffect(() => {
    textareaRef.current?.focus()
  }, [])

  const handleSend = useCallback(() => {
    const msg = value.trim()
    if (!msg || isStreaming || disabled) return
    setValue('')
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto'
      textareaRef.current.focus()
    }
    onSend(msg)
  }, [value, isStreaming, disabled, onSend])

  const handleKeyDown = useCallback((e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }, [handleSend])

  const handleInput = useCallback((e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setValue(e.target.value)
    // Auto-resize up to ~200px
    const el = e.target
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`
  }, [])

  const canSend      = value.trim().length > 0 && !isStreaming && !disabled
  const shortModel   = model.split('/').pop()?.replace(/-instruct.*$/, '').replace(/-v\d+.*$/, '').slice(0, 20) ?? model

  return (
    <div className="shrink-0 px-3 pb-3 pt-2">
      {/* ── Main command bar ─────────────────────────────────────────────── */}
      <div
        className={cn('command-bar overflow-hidden', disabled && 'opacity-60 pointer-events-none')}
      >
        {/* ── Config panel (collapsible) ──────────────────────────────────── */}
        <div
          className="overflow-hidden transition-all duration-200"
          style={{ maxHeight: configOpen ? '120px' : '0px' }}
        >
          <div
            className="flex flex-col sm:flex-row gap-3 px-4 py-3"
            style={{ borderBottom: '1px solid var(--nova-border)' }}
          >
            {/* Model selector */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5 mb-1">
                <Cpu className="h-3 w-3 text-[var(--nova-text-3)]" />
                <span className="text-[9px] font-bold tracking-[0.15em] text-[var(--nova-text-3)] uppercase">
                  Model
                </span>
              </div>
              <div className="relative">
                <select
                  value={model}
                  onChange={e => onModelChange(e.target.value)}
                  className="w-full text-[12px] font-mono pr-6 appearance-none bg-transparent text-[var(--nova-text)] focus:outline-none cursor-pointer truncate"
                >
                  {models.map(m => (
                    <option key={m.id} value={m.id} style={{ background: 'var(--nova-card)' }}>
                      {m.displayName} — {m.tier}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-0 top-1/2 -translate-y-1/2 h-3.5 w-3.5"
                  style={{ color: 'var(--nova-text-3)' }}
                />
              </div>
            </div>

            <div
              className="w-px hidden sm:block self-stretch"
              style={{ background: 'var(--nova-border)' }}
            />

            {/* Working directory */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5 mb-1">
                <Folder className="h-3 w-3 text-[var(--nova-text-3)]" />
                <span className="text-[9px] font-bold tracking-[0.15em] text-[var(--nova-text-3)] uppercase">
                  Working Dir
                </span>
              </div>
              <input
                type="text"
                value={workingDir}
                onChange={e => onWorkingDirChange(e.target.value)}
                className="w-full bg-transparent text-[12px] font-mono text-[var(--nova-text)] focus:outline-none placeholder:text-[var(--nova-text-3)]"
                placeholder="/workspace"
              />
            </div>
          </div>
        </div>

        {/* ── Input row ──────────────────────────────────────────────────── */}
        <div className="flex items-end gap-2 px-3 py-2.5">
          {/* Config toggle */}
          <button
            onClick={() => setConfigOpen(o => !o)}
            title="Configure model & working dir"
            className={cn(
              'shrink-0 flex items-center justify-center w-8 h-8 rounded-lg mb-0.5 transition-all duration-150',
              configOpen
                ? 'text-[var(--nvidia)] bg-[rgba(118,185,0,0.12)] border border-[rgba(118,185,0,0.25)]'
                : 'text-[var(--nova-text-3)] hover:text-[var(--nova-text)] hover:bg-white/5',
            )}
          >
            <Settings2 className="h-4 w-4" />
          </button>

          {/* Textarea */}
          <textarea
            ref={textareaRef}
            value={value}
            onChange={handleInput}
            onKeyDown={handleKeyDown}
            placeholder={
              disabled
                ? 'Awaiting permission decision…'
                : isStreaming
                  ? 'Mission in progress… (Shift+Enter for newline)'
                  : 'Enter your command or question…'
            }
            disabled={disabled}
            rows={1}
            className={cn(
              'flex-1 resize-none bg-transparent py-1.5 text-[13px] leading-relaxed',
              'text-[var(--nova-text)] placeholder:text-[var(--nova-text-3)]',
              'focus:outline-none min-h-[34px] max-h-[200px]',
              disabled && 'cursor-not-allowed',
            )}
          />

          {/* Send / Stop */}
          <div className="shrink-0 mb-0.5">
            {isStreaming ? (
              <button
                onClick={onStop}
                className="btn-stop flex items-center justify-center w-9 h-9"
                title="Stop generation"
              >
                <Square className="h-4 w-4 fill-current" />
              </button>
            ) : (
              <button
                onClick={handleSend}
                disabled={!canSend}
                className={cn(
                  'flex items-center justify-center w-9 h-9 rounded-lg transition-all duration-150',
                  canSend
                    ? 'btn-primary'
                    : 'opacity-30 cursor-not-allowed',
                )}
                style={canSend ? {} : { background: 'var(--nova-card)', border: '1px solid var(--nova-border)' }}
                title="Execute command (Enter)"
              >
                <Send className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {/* ── Status bar ─────────────────────────────────────────────────── */}
        <div
          className="flex items-center justify-between px-4 py-1.5"
          style={{ borderTop: '1px solid var(--nova-border)' }}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="text-[10px] font-mono truncate max-w-[140px] sm:max-w-[200px]"
              style={{ color: 'var(--nova-text-3)' }}
            >
              {shortModel}
            </span>
            {workingDir && workingDir !== '/' && (
              <>
                <span style={{ color: 'var(--nova-border-2)' }}>·</span>
                <span
                  className="text-[10px] font-mono truncate max-w-[80px] sm:max-w-[120px]"
                  style={{ color: 'var(--nova-text-3)' }}
                >
                  {workingDir}
                </span>
              </>
            )}
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <span className="text-[9px] text-[var(--nova-text-3)] hidden sm:block">
              Enter to send · Shift+Enter for newline
            </span>
            <button
              onClick={() => setConfigOpen(o => !o)}
              className="flex items-center gap-1 text-[10px] transition-colors"
              style={{ color: configOpen ? 'var(--nvidia)' : 'var(--nova-text-3)' }}
            >
              <span>Config</span>
              <ChevronDown
                className={cn('h-3 w-3 transition-transform', configOpen && 'rotate-180')}
              />
            </button>
          </div>
        </div>
      </div>

      {/* Disclaimer */}
      <p
        className="text-center text-[9px] font-mono tracking-wide mt-1.5"
        style={{ color: 'var(--nova-text-3)', opacity: 0.5 }}
      >
        NOVA may make mistakes · Verify critical outputs
      </p>
    </div>
  )
}
