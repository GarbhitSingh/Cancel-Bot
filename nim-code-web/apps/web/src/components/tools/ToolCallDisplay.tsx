'use client'

import { useState } from 'react'
import { cn, formatDuration } from '@/lib/utils'
import type { UIToolCall } from '@/store/chatStore'
import {
  Terminal, FileText, FilePen, FileOutput, Search,
  Globe, ChevronDown, ChevronRight, CheckCircle2,
  XCircle, FolderSearch, ListChecks, HelpCircle,
} from 'lucide-react'

interface ToolCallDisplayProps {
  toolCall: UIToolCall
  compact?: boolean
}

/* ── Per-tool display metadata ─────────────────────────────────────────────── */
const TOOL_META: Record<string, {
  icon: React.FC<{ className?: string; style?: React.CSSProperties }>
  color: string
  label: string
}> = {
  Bash:           { icon: Terminal,     color: '#F97316', label: 'Shell' },
  Read:           { icon: FileText,     color: '#22D3EE', label: 'Read File' },
  Edit:           { icon: FilePen,      color: '#76B900', label: 'Edit File' },
  Write:          { icon: FileOutput,   color: '#76B900', label: 'Write File' },
  Grep:           { icon: Search,       color: '#8B5CF6', label: 'Grep Search' },
  Glob:           { icon: FolderSearch, color: '#22D3EE', label: 'Find Files' },
  WebFetch:       { icon: Globe,        color: '#3B82F6', label: 'Web Fetch' },
  WebSearch:      { icon: Globe,        color: '#3B82F6', label: 'Web Search' },
  TodoWrite:      { icon: ListChecks,   color: '#F59E0B', label: 'Update Tasks' },
  AskUserQuestion:{ icon: HelpCircle,   color: '#8B5CF6', label: 'Ask User' },
}

function getToolMeta(name: string) {
  return TOOL_META[name] ?? { icon: Terminal, color: '#6B7280', label: name }
}

/* ── Compact chip variant ─────────────────────────────────────────────────── */
export function ToolCallDisplay({ toolCall, compact = false }: ToolCallDisplayProps) {
  const [expanded, setExpanded] = useState(false)
  const meta    = getToolMeta(toolCall.name)
  const summary = getToolSummary(toolCall)

  const isRunning   = toolCall.status === 'running'
  const isDone      = toolCall.status === 'done'
  const isError     = toolCall.status === 'error' || (toolCall.isError === true)

  /* ── Status icon ──────────────────────────────────────────────────────── */
  const StatusIcon = () => {
    if (isRunning) {
      return (
        <svg
          className="h-3.5 w-3.5 shrink-0 text-[var(--cyan)]"
          style={{ animation: 'novaSpin 1s linear infinite' }}
          viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"
        >
          <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83" />
        </svg>
      )
    }
    if (isError) {
      return <XCircle className="h-3.5 w-3.5 shrink-0 text-red-400" />
    }
    return <CheckCircle2 className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--nvidia)' }} />
  }

  /* ── Border & background based on status ─────────────────────────────── */
  const cardStyle: React.CSSProperties = isRunning
    ? { background: 'rgba(34,211,238,0.05)', border: '1px solid rgba(34,211,238,0.2)' }
    : isError
      ? { background: 'rgba(239,68,68,0.05)', border: '1px solid rgba(239,68,68,0.2)' }
      : { background: 'var(--nova-card)', border: '1px solid var(--nova-border)' }

  if (compact) {
    return (
      <div
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-medium"
        style={cardStyle}
      >
        <StatusIcon />
        <meta.icon
          className="h-3 w-3"
          style={{ color: meta.color }}
        />
        <span style={{ color: 'var(--nova-text)' }}>{meta.label}</span>
        {summary && (
          <span className="truncate max-w-[100px] font-mono" style={{ color: 'var(--nova-text-3)' }}>
            {summary}
          </span>
        )}
        {toolCall.durationMs != null && (
          <span className="font-mono" style={{ color: 'var(--nova-text-3)' }}>
            {formatDuration(toolCall.durationMs)}
          </span>
        )}
      </div>
    )
  }

  /* ── Full artifact card ──────────────────────────────────────────────── */
  return (
    <div className="rounded-xl overflow-hidden" style={cardStyle}>
      {/* Card header — clickable to expand */}
      <button
        onClick={() => setExpanded(e => !e)}
        className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-left transition-all hover:bg-white/[0.025]"
      >
        {/* Tool icon */}
        <div
          className="shrink-0 flex items-center justify-center w-6 h-6 rounded-md"
          style={{ background: `${meta.color}18`, border: `1px solid ${meta.color}30` }}
        >
          <meta.icon className="h-3.5 w-3.5" style={{ color: meta.color }} />
        </div>

        {/* Tool name + summary */}
        <div className="flex-1 min-w-0 flex items-center gap-2">
          <span className="text-[11px] font-semibold shrink-0" style={{ color: meta.color }}>
            {meta.label}
          </span>
          {summary && (
            <span
              className="text-[11px] font-mono truncate"
              style={{ color: 'var(--nova-text-3)' }}
            >
              {summary}
            </span>
          )}
        </div>

        {/* Right side: duration + status + expand toggle */}
        <div className="flex items-center gap-2 shrink-0 ml-auto">
          {toolCall.durationMs != null && (
            <span
              className="text-[10px] font-mono badge badge-muted"
            >
              {formatDuration(toolCall.durationMs)}
            </span>
          )}
          <StatusIcon />
          {expanded
            ? <ChevronDown className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--nova-text-3)' }} />
            : <ChevronRight className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--nova-text-3)' }} />
          }
        </div>
      </button>

      {/* ── Expanded content (input + output) ──────────────────────────── */}
      {expanded && (
        <div style={{ borderTop: '1px solid var(--nova-border)' }}>
          {/* Input */}
          <div className="px-4 py-3">
            <div
              className="text-[9px] font-bold tracking-[0.15em] uppercase mb-2"
              style={{ color: 'var(--nova-text-3)' }}
            >
              Input
            </div>
            <pre
              className="text-[11px] font-mono p-3 rounded-lg overflow-x-auto whitespace-pre-wrap break-all"
              style={{
                background: 'rgba(0,0,0,0.25)',
                border: '1px solid var(--nova-border)',
                color: 'var(--nova-text-2)',
                maxHeight: '144px',
                overflowY: 'auto',
              }}
            >
              {formatInput(toolCall.input)}
            </pre>
          </div>

          {/* Output */}
          {toolCall.output != null && (
            <div className="px-4 pb-4">
              <div
                className={cn(
                  'text-[9px] font-bold tracking-[0.15em] uppercase mb-2',
                )}
                style={{ color: isError ? 'var(--red)' : 'var(--nvidia)' }}
              >
                {isError ? '⚠ Error' : '✓ Output'}
              </div>
              <pre
                className="text-[11px] font-mono p-3 rounded-lg overflow-x-auto whitespace-pre-wrap break-all"
                style={{
                  background: isError ? 'rgba(239,68,68,0.08)' : 'rgba(0,0,0,0.25)',
                  border: isError
                    ? '1px solid rgba(239,68,68,0.2)'
                    : '1px solid var(--nova-border)',
                  color: isError ? '#FCA5A5' : 'var(--nova-text-2)',
                  maxHeight: '192px',
                  overflowY: 'auto',
                }}
              >
                {formatOutput(toolCall.output)}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

/* ── Helper functions ──────────────────────────────────────────────────────── */
function getToolSummary(tc: UIToolCall): string {
  const i = tc.input
  if (!i) return ''
  switch (tc.name) {
    case 'Bash':            return trunc(String(i['command'] ?? ''), 60)
    case 'Read':            return String(i['file_path'] ?? '')
    case 'Edit':
    case 'Write':           return String(i['file_path'] ?? '')
    case 'Grep':            return `/${String(i['pattern'] ?? '')}/`
    case 'Glob':            return String(i['pattern'] ?? '')
    case 'WebFetch':        return String(i['url'] ?? '')
    case 'WebSearch':       return String(i['query'] ?? '')
    case 'AskUserQuestion': return trunc(String(i['question'] ?? ''), 60)
    default:                return ''
  }
}

function trunc(s: string, n: number) { return s.length > n ? s.slice(0, n) + '…' : s }

function formatInput(input: Record<string, unknown>): string {
  try { return JSON.stringify(input, null, 2) } catch { return String(input) }
}

function formatOutput(output: unknown): string {
  if (typeof output === 'string') return output
  try { return JSON.stringify(output, null, 2) } catch { return String(output) }
}
