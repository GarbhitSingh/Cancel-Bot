'use client'

import { useCallback, useRef } from 'react'
import { useChatStore } from '@/store/chatStore'
import type { AppSSEEvent } from '@nim-code/shared'

export function useChat() {
  const store = useChatStore()
  const abortRef = useRef<AbortController | null>(null)

  const sendMessage = useCallback(async (message: string) => {
    if (!message.trim() || store.isStreaming) return

    // Add user message immediately
    const userMsgId = `user-${Date.now()}`
    store.addUserMessage(userMsgId, message)
    store.setStreaming(true)
    store.setError(null)

    // Abort any previous stream
    abortRef.current?.abort()
    const abort = new AbortController()
    abortRef.current = abort

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: store.sessionId,
          message,
          model: store.model,
          workingDir: store.workingDir,
        }),
        signal: abort.signal,
      })

      if (!res.ok) {
        const err = await res.json() as { error?: string }
        store.setError(err.error ?? 'Request failed')
        store.setStreaming(false)
        return
      }

      // Update session ID from header
      const newSessionId = res.headers.get('X-Session-ID')
      if (newSessionId && newSessionId !== store.sessionId) {
        store.setSession(newSessionId, store.model, store.workingDir)
      }

      // Consume SSE stream
      const reader = res.body?.getReader()
      if (!reader) return

      const decoder = new TextDecoder()
      let buffer = ''

      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop() ?? ''

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const data = line.slice(6).trim()
            if (!data || data === '[DONE]') continue
            try {
              const event = JSON.parse(data) as AppSSEEvent
              store.applySSEEvent(event)
            } catch {
              // Ignore malformed JSON
            }
          }
        }
      }
    } catch (err: unknown) {
      const e = err as { name?: string; message?: string }
      if (e.name !== 'AbortError') {
        store.setError(e.message ?? 'Connection error')
        store.setStreaming(false)
      }
    }
  }, [store])

  const stopStreaming = useCallback(() => {
    abortRef.current?.abort()
    store.setStreaming(false)
  }, [store])

  const resolvePermission = useCallback(async (
    requestId: string,
    decision: 'allow_once' | 'allow_always' | 'deny',
  ) => {
    store.removePermissionRequest(requestId)
    await fetch('/api/chat', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId: store.sessionId, requestId, decision }),
    })
  }, [store])

  return {
    messages: store.messages,
    currentAssistantText: store.currentAssistantText,
    currentThinkingText: store.currentThinkingText,
    activeToolCalls: store.activeToolCalls,
    pendingPermissions: store.pendingPermissions,
    isStreaming: store.isStreaming,
    error: store.error,
    sessionId: store.sessionId,
    totalUsage: store.totalUsage,
    sessionCostUsd: store.sessionCostUsd,
    todos: store.todos,
    model: store.model,
    sendMessage,
    stopStreaming,
    resolvePermission,
  }
}
