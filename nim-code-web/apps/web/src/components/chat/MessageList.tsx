'use client'

import type { UIMessage, UIToolCall } from '@/store/chatStore'
import { MessageItem, StreamingAssistantMessage } from './MessageItem'
import { useChatStore } from '@/store/chatStore'

interface MessageListProps {
  messages: UIMessage[]
  currentAssistantText: string
  currentThinkingText: string
  activeToolCalls: Map<string, UIToolCall>
  isStreaming: boolean
}

export function MessageList({
  messages,
  currentAssistantText,
  currentThinkingText,
  activeToolCalls,
  isStreaming,
}: MessageListProps) {
  const model = useChatStore(s => s.model)

  return (
    <div className="flex flex-col gap-3 px-4 py-6 max-w-3xl mx-auto w-full pb-8">
      {messages.map(msg => (
        <MessageItem key={msg.id} message={msg} />
      ))}
      {isStreaming && (
        <StreamingAssistantMessage
          text={currentAssistantText}
          thinkingText={currentThinkingText}
          activeToolCalls={activeToolCalls}
          model={model}
        />
      )}
      {/* Bottom padding so last message clears input bar */}
      <div className="h-2" aria-hidden="true" />
    </div>
  )
}
