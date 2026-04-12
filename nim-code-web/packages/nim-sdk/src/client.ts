import OpenAI from 'openai'

const NIM_BASE_URL = 'https://integrate.api.nvidia.com/v1'

let _client: OpenAI | null = null

/**
 * Create a new NVIDIA NIM client using the OpenAI-compatible SDK.
 */
export function createNIMClient(apiKey: string): OpenAI {
  return new OpenAI({
    apiKey,
    baseURL: NIM_BASE_URL,
    defaultHeaders: {
      'User-Agent': 'nim-code-web/1.0',
    },
    maxRetries: 3,
    timeout: 600_000, // 10 minutes — agentic loops can be long
  })
}

/**
 * Get or create the shared NIM client singleton.
 * Reads NVIDIA_API_KEY from environment.
 */
export function getNIMClient(): OpenAI {
  if (_client) return _client
  const key = process.env.NVIDIA_API_KEY
  if (!key) throw new Error('NVIDIA_API_KEY environment variable is not set')
  _client = createNIMClient(key)
  return _client
}

/**
 * Reset the singleton (useful for testing or key rotation).
 */
export function resetNIMClient(): void {
  _client = null
}
