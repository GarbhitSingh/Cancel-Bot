'use client'

import { useEffect, useRef } from 'react'
import { MessageList } from './MessageList'
import { useChatStore } from '@/store/chatStore'
import type { UIMessage } from '@/store/chatStore'
import { Terminal, GitBranch, Globe, Layers, Sparkles, Search } from 'lucide-react'

interface ChatWindowProps {
  messages: UIMessage[]
  isStreaming: boolean
}

export function ChatWindow({ messages, isStreaming }: ChatWindowProps) {
  const scrollRef            = useRef<HTMLDivElement>(null)
  const currentAssistantText = useChatStore(s => s.currentAssistantText)
  const currentThinkingText  = useChatStore(s => s.currentThinkingText)
  const activeToolCalls      = useChatStore(s => s.activeToolCalls)

  // Smart auto-scroll: only if near bottom
  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    const threshold = 280
    const distFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight
    if (distFromBottom < threshold) {
      el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
    }
  }, [messages, currentAssistantText, activeToolCalls.size])

  const isEmpty = messages.length === 0 && !isStreaming

  return (
    <div ref={scrollRef} className="flex-1 nova-scroll relative">
      {isEmpty ? (
        <WelcomeScreen />
      ) : (
        <MessageList
          messages={messages}
          currentAssistantText={currentAssistantText}
          currentThinkingText={currentThinkingText}
          activeToolCalls={activeToolCalls}
          isStreaming={isStreaming}
        />
      )}
    </div>
  )
}

/* ── NOVA Welcome Screen ──────────────────────────────────────────────────── */
function WelcomeScreen() {
  return (
    <div className="flex flex-col items-center justify-center h-full min-h-[400px] px-6 py-10 select-none">
      {/* Logo cluster */}
      <div className="flex flex-col items-center mb-10">
        {/* Hex mark */}
        <div
          className="flex items-center justify-center w-20 h-20 rounded-2xl mb-6 ring-pulse-green"
          style={{
            background: 'rgba(118,185,0,0.08)',
            border: '1.5px solid rgba(118,185,0,0.3)',
          }}
        >
          <svg width="38" height="38" viewBox="0 0 38 38" fill="none" aria-label="NOVA logo">
            <polygon
              points="19,3 33.5,11 33.5,27 19,35 4.5,27 4.5,11"
              stroke="#76B900"
              strokeWidth="1.8"
              fill="rgba(118,185,0,0.1)"
            />
            {/* N letter inside */}
            <path d="M13 25V13L19 25V13" stroke="#76B900" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M25 13V25" stroke="#76B900" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </div>

        {/* Brand */}
        <div className="text-center">
          <div
            className="text-4xl font-bold tracking-[0.08em] mb-1"
            style={{ color: 'var(--nova-text)' }}
          >
            NOVA
          </div>
          <div
            className="text-[11px] font-semibold tracking-[0.3em] uppercase"
            style={{ color: 'var(--nova-text-3)' }}
          >
            Mission Control
          </div>
          <div
            className="text-[12px] mt-3 max-w-xs leading-relaxed text-center"
            style={{ color: 'var(--nova-text-2)' }}
          >
            AI coding agent powered by NVIDIA NIM.
            Execute tasks, write code, and ship — from one command.
          </div>
        </div>
      </div>

      {/* Capability grid — responsive */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 w-full max-w-lg">
        {CAPABILITIES.map(cap => (
          <CapabilityCard key={cap.label} {...cap} />
        ))}
      </div>

      {/* Prompt hint */}
      <div
        className="mt-8 px-5 py-2.5 rounded-full text-[11px] font-mono"
        style={{
          background: 'var(--nova-card)',
          border: '1px solid var(--nova-border)',
          color: 'var(--nova-text-3)',
        }}
      >
        Enter a command below to launch your mission ↓
      </div>

      {/* Model info */}
      <div className="mt-3 text-[10px]" style={{ color: 'var(--nova-text-3)' }}>
        Powered by NVIDIA NIM API · 8 models available
      </div>
    </div>
  )
}

function CapabilityCard({
  label, desc, icon: Icon, color, border,
}: {
  label: string
  desc: string
  icon: React.FC<{ className?: string }>
  color: string
  border: string
}) {
  return (
    <div
      className="flex flex-col gap-2 p-3.5 rounded-xl transition-all duration-150 cursor-default group hover:scale-[1.02]"
      style={{
        background: 'var(--nova-card)',
        border: `1px solid var(--nova-border)`,
      }}
      onMouseEnter={e => { (e.currentTarget as HTMLDivElement).style.borderColor = border }}
      onMouseLeave={e => { (e.currentTarget as HTMLDivElement).style.borderColor = 'var(--nova-border)' }}
    >
      <div
        className="flex items-center justify-center w-8 h-8 rounded-lg"
        style={{ background: `${color}15`, border: `1px solid ${color}30`, color }}
      >
        <Icon className="h-4 w-4" />
      </div>
      <div>
        <div className="text-[11px] font-semibold" style={{ color: 'var(--nova-text)' }}>
          {label}
        </div>
        <div className="text-[10px] mt-0.5 leading-snug" style={{ color: 'var(--nova-text-3)' }}>
          {desc}
        </div>
      </div>
    </div>
  )
}

const CAPABILITIES = [
  {
    label: 'Shell Execution',
    desc:  'Run bash commands and scripts',
    icon:  Terminal,
    color: '#F97316',
    border: '#F9731650',
  },
  {
    label: 'File Operations',
    desc:  'Read, write & edit any file',
    icon:  Layers,
    color: '#76B900',
    border: '#76B90050',
  },
  {
    label: 'Web Browsing',
    desc:  'Fetch and parse web content',
    icon:  Globe,
    color: '#22D3EE',
    border: '#22D3EE50',
  },
  {
    label: 'Code Generation',
    desc:  'Write, refactor & debug code',
    icon:  GitBranch,
    color: '#8B5CF6',
    border: '#8B5CF650',
  },
  {
    label: 'Task Planning',
    desc:  'Breaks work into tracked steps',
    icon:  Sparkles,
    color: '#F59E0B',
    border: '#F59E0B50',
  },
  {
    label: 'Deep Research',
    desc:  'Search and synthesize info',
    icon:  Search,
    color: '#3B82F6',
    border: '#3B82F650',
  },
]
