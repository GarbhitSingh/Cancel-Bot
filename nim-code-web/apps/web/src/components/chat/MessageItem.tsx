'use client'

import { useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { cn } from '@/lib/utils'
import type { UIMessage, UIToolCall } from '@/store/chatStore'
import { ToolCallDisplay } from '@/components/tools/ToolCallDisplay'
import { Brain, ChevronDown, ChevronRight, Zap } from 'lucide-react'

interface MessageItemProps { message: UIMessage }

export function MessageItem({ message }: MessageItemProps) {
  switch (message.type) {
    case 'user':      return <UserMessage message={message} />
    case 'assistant': return <AssistantMessage message={message} />
    case 'system':    return <SystemMessage message={message} />
    default:          return null
  }
}

/* ── User message ─────────────────────────────────────────────────────────── */
function UserMessage({ message }: MessageItemProps) {
  return (
    <div className="flex justify-end gap-2 animate-slide-up">
      <div className="flex flex-col items-end max-w-[85%] sm:max-w-[75%]">
        <div className="text-[9px] font-bold tracking-[0.15em] text-[var(--nova-text-3)] mb-1.5 mr-1">
          YOU
        </div>
        <div
          className="px-4 py-3 rounded-2xl rounded-tr-sm text-[13px] leading-relaxed whitespace-pre-wrap break-words"
          style={{
            background: 'var(--nova-card-2)',
            border: '1px solid var(--nova-border-2)',
            color: 'var(--nova-text)',
          }}
        >
          {message.content}
        </div>
      </div>
    </div>
  )
}

/* ── Assistant message ────────────────────────────────────────────────────── */
function AssistantMessage({ message }: MessageItemProps) {
  // Shorten model for display
  const shortModel = (message.model?.split('/').pop() ?? 'agent')
    .replace(/-instruct.*$/, '')
    .replace(/-v\d+.*$/, '')

  return (
    <div className="flex gap-3 items-start animate-slide-up">
      {/* Agent avatar */}
      <div className="shrink-0 mt-6">
        <AgentAvatar />
      </div>

      <div className="flex-1 min-w-0">
        {/* Model label */}
        <div className="text-[9px] font-bold tracking-[0.15em] text-[var(--nova-text-3)] mb-2 uppercase">
          {shortModel}
        </div>

        {/* Tool calls */}
        {message.toolCalls && message.toolCalls.length > 0 && (
          <div className="space-y-2 mb-3">
            {message.toolCalls.map(tc => (
              <ToolCallDisplay key={tc.id} toolCall={tc} />
            ))}
          </div>
        )}

        {/* Text content */}
        {message.content && (
          <div
            className="px-4 py-3.5 rounded-2xl rounded-tl-sm"
            style={{
              background: 'var(--nova-card)',
              border: '1px solid var(--nova-border)',
            }}
          >
            <MarkdownContent content={message.content} />
          </div>
        )}
      </div>
    </div>
  )
}

/* ── System message ───────────────────────────────────────────────────────── */
function SystemMessage({ message }: MessageItemProps) {
  if (message.subtype === 'compact') {
    return (
      <div className="flex items-center justify-center py-2 animate-fade-in">
        <div
          className="flex items-center gap-2 px-4 py-1.5 rounded-full text-[10px] font-mono"
          style={{
            background: 'var(--nova-card)',
            border: '1px solid var(--nova-border)',
            color: 'var(--nova-text-3)',
          }}
        >
          <Zap className="h-3 w-3" style={{ color: 'var(--nvidia)' }} />
          {message.content}
        </div>
      </div>
    )
  }

  return (
    <div
      className={cn(
        'flex items-start gap-2 px-4 py-3 rounded-xl text-[12px] animate-fade-in max-w-2xl mx-auto w-full',
        message.subtype === 'error' ? 'nova-card-red text-red-400' : 'nova-surface text-[var(--nova-text-2)]',
      )}
    >
      <span className="leading-relaxed">{message.content}</span>
    </div>
  )
}

/* ── Streaming (live) assistant message ───────────────────────────────────── */
interface StreamingMsgProps {
  text: string
  thinkingText: string
  activeToolCalls: Map<string, UIToolCall>
  model: string
}

export function StreamingAssistantMessage({ text, thinkingText, activeToolCalls, model }: StreamingMsgProps) {
  const [thinkExpanded, setThinkExpanded] = useState(true)
  const shortModel = model.split('/').pop()?.replace(/-instruct.*$/, '').replace(/-v\d+.*$/, '') ?? 'agent'
  const toolCallsArr = Array.from(activeToolCalls.values())

  return (
    <div className="flex gap-3 items-start animate-slide-up">
      {/* Agent avatar — pulsing when live */}
      <div className="shrink-0 mt-6">
        <AgentAvatar streaming />
      </div>

      <div className="flex-1 min-w-0">
        {/* Label */}
        <div className="flex items-center gap-2 mb-2">
          <div className="text-[9px] font-bold tracking-[0.15em] text-[var(--cyan)] uppercase">
            {shortModel}
          </div>
          {/* Streaming dots */}
          <div className="flex gap-0.5 items-center">
            {[0, 1, 2].map(i => (
              <span
                key={i}
                className="w-1 h-1 rounded-full"
                style={{
                  background: 'var(--cyan)',
                  opacity: 0.7,
                  animation: `novaPulseDot 1s ease-in-out ${i * 0.2}s infinite`,
                }}
              />
            ))}
          </div>
        </div>

        {/* Chain-of-thought / thinking */}
        {thinkingText && (
          <div
            className="mb-3 rounded-xl overflow-hidden"
            style={{
              background: 'rgba(139,92,246,0.06)',
              border: '1px solid rgba(139,92,246,0.18)',
            }}
          >
            <button
              onClick={() => setThinkExpanded(e => !e)}
              className="w-full flex items-center gap-2 px-3 py-2.5 text-left"
            >
              <Brain className="h-3.5 w-3.5 shrink-0" style={{ color: '#A78BFA' }} />
              <span className="text-[10px] font-bold tracking-[0.1em]" style={{ color: '#A78BFA' }}>
                REASONING…
              </span>
              <span className="ml-auto">
                {thinkExpanded
                  ? <ChevronDown className="h-3.5 w-3.5" style={{ color: '#A78BFA' }} />
                  : <ChevronRight className="h-3.5 w-3.5" style={{ color: '#A78BFA' }} />
                }
              </span>
            </button>
            {thinkExpanded && (
              <div
                className="px-4 pb-3 text-[11px] leading-relaxed whitespace-pre-wrap break-words font-mono"
                style={{
                  color: 'rgba(167,139,250,0.7)',
                  borderTop: '1px solid rgba(139,92,246,0.15)',
                  paddingTop: '10px',
                }}
              >
                {thinkingText}
              </div>
            )}
          </div>
        )}

        {/* Active tool calls */}
        {toolCallsArr.length > 0 && (
          <div className="space-y-2 mb-3">
            {toolCallsArr.map(tc => (
              <ToolCallDisplay key={tc.id} toolCall={tc} />
            ))}
          </div>
        )}

        {/* Streaming text OR loading indicator */}
        {text ? (
          <div
            className="px-4 py-3.5 rounded-2xl rounded-tl-sm"
            style={{
              background: 'var(--nova-card)',
              border: '1px solid var(--nova-border)',
            }}
          >
            <MarkdownContent content={text} />
            {/* Blinking cursor */}
            <span
              className="inline-block w-[2px] h-[14px] bg-[var(--cyan)] ml-0.5 align-middle"
              style={{ animation: 'novaCursorBlink 0.9s step-end infinite' }}
            />
          </div>
        ) : toolCallsArr.length === 0 && !thinkingText ? (
          /* Initial loading state */
          <div
            className="flex items-center gap-2.5 px-4 py-3 rounded-xl w-fit"
            style={{
              background: 'rgba(34,211,238,0.06)',
              border: '1px solid rgba(34,211,238,0.15)',
            }}
          >
            {[0, 1, 2].map(i => (
              <span
                key={i}
                className="w-1.5 h-1.5 rounded-full"
                style={{
                  background: 'var(--cyan)',
                  animation: `novaPulseDot 1s ease-in-out ${i * 0.18}s infinite`,
                }}
              />
            ))}
          </div>
        ) : null}
      </div>
    </div>
  )
}

/* ── Agent avatar ─────────────────────────────────────────────────────────── */
function AgentAvatar({ streaming = false }: { streaming?: boolean }) {
  return (
    <div
      className="w-7 h-7 rounded-full flex items-center justify-center"
      style={
        streaming
          ? {
              background: 'rgba(34,211,238,0.1)',
              border: '1.5px solid rgba(34,211,238,0.35)',
              boxShadow: '0 0 10px rgba(34,211,238,0.2)',
            }
          : {
              background: 'rgba(118,185,0,0.1)',
              border: '1.5px solid rgba(118,185,0,0.3)',
            }
      }
    >
      {/* Mini hex */}
      <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
        <polygon
          points="7,1.5 11.5,4 11.5,10 7,12.5 2.5,10 2.5,4"
          stroke={streaming ? 'var(--cyan)' : 'var(--nvidia)'}
          strokeWidth="1.2"
          fill={streaming ? 'rgba(34,211,238,0.15)' : 'rgba(118,185,0,0.15)'}
        />
        <circle cx="7" cy="7" r="1.5" fill={streaming ? 'var(--cyan)' : 'var(--nvidia)'} />
      </svg>
    </div>
  )
}

/* ── Markdown renderer ────────────────────────────────────────────────────── */
function MarkdownContent({ content }: { content: string }) {
  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm]}
      className="nova-prose"
      components={{
        // Override code blocks for proper formatting
        code({ node: _node, className, children, ...props }) {
          const isBlock = className !== undefined
          if (!isBlock) {
            return <code className={className} {...props}>{children}</code>
          }
          return (
            <pre style={{ margin: 0 }}>
              <code className={className} {...props}>{children}</code>
            </pre>
          )
        },
      }}
    >
      {content}
    </ReactMarkdown>
  )
}
