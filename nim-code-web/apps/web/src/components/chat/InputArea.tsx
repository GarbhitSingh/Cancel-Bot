'use client'

import { useState, useRef, useCallback } from 'react'
import { cn } from '@/lib/utils'
import { Send, Square, Paperclip } from 'lucide-react'

interface InputAreaProps {
  onSend: (message: string) => void
  onStop: () => void
  isStreaming: boolean
  disabled?: boolean
}

export function InputArea({ onSend, onStop, isStreaming, disabled = false }: InputAreaProps) {
  const [value, setValue] = useState('')
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  const handleSend = useCallback(() => {
    const msg = value.trim()
    if (!msg || isStreaming) return
    setValue('')
    // Reset textarea height
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto'
    }
    onSend(msg)
  }, [value, isStreaming, onSend])

  const handleKeyDown = useCallback((e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }, [handleSend])

  const handleInput = useCallback((e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setValue(e.target.value)
    // Auto-resize
    const el = e.target
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 240)}px`
  }, [])

  const canSend = value.trim().length > 0 && !isStreaming && !disabled

  return (
    <div className="px-4 pb-3 pt-2 shrink-0">
      <div className={cn(
        'flex items-end gap-2 rounded-xl border bg-card transition-colors',
        disabled
          ? 'opacity-60 border-border'
          : 'border-border focus-within:border-nvidia-600/50',
      )}>
        {/* Attach button (placeholder) */}
        <button
          disabled
          className="p-2.5 mb-0.5 text-muted-foreground opacity-40 cursor-not-allowed"
          title="File attachment (coming soon)"
        >
          <Paperclip className="h-4 w-4" />
        </button>

        {/* Textarea */}
        <textarea
          ref={textareaRef}
          value={value}
          onChange={handleInput}
          onKeyDown={handleKeyDown}
          placeholder={
            disabled
              ? 'Waiting for permission decision…'
              : isStreaming
                ? 'Message (Shift+Enter for newline)…'
                : 'Message NIM Code (Enter to send, Shift+Enter for newline)'
          }
          disabled={disabled}
          rows={1}
          className={cn(
            'flex-1 resize-none bg-transparent py-3 pr-2 text-sm text-foreground placeholder:text-muted-foreground',
            'focus:outline-none min-h-[44px] max-h-[240px] leading-relaxed',
            disabled && 'cursor-not-allowed',
          )}
          style={{ height: 'auto' }}
        />

        {/* Send / Stop button */}
        <div className="p-1.5 mb-1 shrink-0">
          {isStreaming ? (
            <button
              onClick={onStop}
              className="flex items-center justify-center w-8 h-8 rounded-lg bg-destructive/10 hover:bg-destructive/20 text-destructive transition-colors"
              title="Stop generation"
            >
              <Square className="h-3.5 w-3.5 fill-current" />
            </button>
          ) : (
            <button
              onClick={handleSend}
              disabled={!canSend}
              className={cn(
                'flex items-center justify-center w-8 h-8 rounded-lg transition-all',
                canSend
                  ? 'bg-nvidia-600 hover:bg-nvidia-600/90 text-white shadow-sm hover:shadow-nvidia-600/20 hover:shadow-md'
                  : 'bg-muted text-muted-foreground cursor-not-allowed',
              )}
              title="Send message"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      <p className="text-center text-xs text-muted-foreground/50 mt-1.5">
        NIM Code can make mistakes. Verify important outputs.
      </p>
    </div>
  )
}
