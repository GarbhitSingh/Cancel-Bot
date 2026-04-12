import { NextRequest } from 'next/server'
import { ConversationEngine } from '@nim-code/core'
import type { ChatRequest, PermissionDecisionRequest } from '@nim-code/shared'
import type { AppSSEEvent } from '@nim-code/shared'

// ── Active engines (per session) ──────────────────────────────────────────────
// In production this would be replaced with a proper session store (Redis etc.)
const activeEngines = new Map<string, ConversationEngine>()

// ── POST /api/chat ─────────────────────────────────────────────────────────────

export async function POST(req: NextRequest): Promise<Response> {
  let body: ChatRequest
  try {
    body = await req.json() as ChatRequest
  } catch {
    return Response.json({ error: 'Invalid JSON body' }, { status: 400 })
  }

  const { sessionId, message, model, workingDir } = body

  if (!message?.trim()) {
    return Response.json({ error: 'Message is required' }, { status: 400 })
  }

  // Get or create engine
  let engine: ConversationEngine
  try {
    if (sessionId && activeEngines.has(sessionId)) {
      engine = activeEngines.get(sessionId)!
    } else if (sessionId) {
      // Resume from DB
      engine = await ConversationEngine.resume(sessionId, {
        ...(model ? { model } : {}),
        ...(workingDir ? { workingDir } : {}),
      })
      activeEngines.set(sessionId, engine)
    } else {
      // New session
      engine = ConversationEngine.create({
        model: model ?? 'nvidia/llama-3.1-nemotron-ultra-253b-v1',
        workingDir: workingDir ?? process.cwd(),
        permissionMode: 'auto', // default to auto for smooth demo
      })
      activeEngines.set(engine.sessionId, engine)
    }
  } catch (err: unknown) {
    const e = err as { message?: string }
    return Response.json({ error: `Session error: ${e.message}` }, { status: 500 })
  }

  // Create SSE stream
  const encoder = new TextEncoder()

  const stream = new ReadableStream({
    async start(controller) {
      const enqueue = (event: AppSSEEvent) => {
        try {
          const data = `data: ${JSON.stringify(event)}\n\n`
          controller.enqueue(encoder.encode(data))
        } catch {
          // Stream already closed
        }
      }

      // Send keep-alive comments every 15s to prevent timeout
      const keepAliveInterval = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(': keep-alive\n\n'))
        } catch {
          clearInterval(keepAliveInterval)
        }
      }, 15_000)

      try {
        for await (const event of engine.submitMessage(message)) {
          enqueue(event)
        }
      } catch (err: unknown) {
        const e = err as { message?: string }
        enqueue({
          type: 'error',
          code: 'ENGINE_ERROR',
          message: e.message ?? 'Unknown error',
          retryable: false,
        })
      } finally {
        clearInterval(keepAliveInterval)
        controller.close()
      }
    },
  })

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      'Connection': 'keep-alive',
      'X-Session-ID': engine.sessionId,
      'Access-Control-Allow-Origin': '*',
    },
  })
}

// ── POST /api/chat/permission ──────────────────────────────────────────────────

export async function PATCH(req: NextRequest): Promise<Response> {
  const { sessionId, requestId, decision } = await req.json() as {
    sessionId: string
    requestId: string
    decision: PermissionDecisionRequest['decision']
  }

  const engine = activeEngines.get(sessionId)
  if (!engine) {
    return Response.json({ error: 'Session not found' }, { status: 404 })
  }

  engine.resolvePermission(requestId, {
    granted: decision !== 'deny',
    permanent: decision === 'allow_always',
  })

  return Response.json({ ok: true })
}
