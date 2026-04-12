import { getAllModels, DEFAULT_MODEL_KEY, NIM_MODELS } from '@nim-code/nim-sdk'
import type { ModelsResponse } from '@nim-code/shared'

export async function GET(): Promise<Response> {
  const models = getAllModels()
  const defaultModel = NIM_MODELS[DEFAULT_MODEL_KEY]?.id ?? models[0]?.id ?? ''
  return Response.json({ models, defaultModel } satisfies ModelsResponse)
}
