import { NextRequest } from 'next/server'
import { SessionStorage } from '@nim-code/core'
import type { SessionListResponse, SessionDetailResponse } from '@nim-code/shared'

export async function GET(): Promise<Response> {
  const rows = SessionStorage.list(100)
  const sessions: SessionListResponse['sessions'] = rows.map(r => ({
    id: r.id,
    title: r.title,
    model: r.model,
    workingDir: r.working_dir,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    messageCount: r.message_count ?? 0,
    totalTokens: r.total_prompt_tokens + r.total_completion_tokens,
    totalCostUsd: r.total_cost_usd,
  }))
  return Response.json({ sessions } satisfies SessionListResponse)
}

export async function DELETE(req: NextRequest): Promise<Response> {
  const { searchParams } = new URL(req.url)
  const id = searchParams.get('id')
  if (!id) return Response.json({ error: 'id required' }, { status: 400 })
  SessionStorage.delete(id)
  return Response.json({ ok: true })
}
