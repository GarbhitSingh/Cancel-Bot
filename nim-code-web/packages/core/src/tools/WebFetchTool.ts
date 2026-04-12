import { z } from 'zod'
import { buildTool } from '../Tool'

const MAX_OUTPUT_CHARS = 50_000

function htmlToText(html: string): string {
  // Remove script and style blocks (including their contents)
  let text = html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')

  // Strip all remaining HTML tags
  text = text.replace(/<[^>]+>/g, ' ')

  // Decode common HTML entities
  text = text
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&nbsp;/gi, ' ')

  // Collapse all whitespace (spaces, tabs, newlines) to single spaces/newlines
  text = text
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()

  return text
}

export const WebFetchTool = buildTool({
  name: 'WebFetch',
  synopsis: 'Fetch the content of a URL and return readable text',
  icon: '🌐',
  category: 'web',

  inputSchema: z.object({
    url: z.string().url().describe('The URL to fetch'),
    prompt: z.string().optional().describe('Optional hint describing what information to extract from the page'),
  }),

  async call(input, context) {
    context.emitEvent({
      type: 'tool_call_start',
      toolCallId: context.currentToolCallId,
      toolName: 'WebFetch',
      input: {
        url: input.url,
        ...(input.prompt !== undefined ? { prompt: input.prompt } : {}),
      },
    })

    let response: Response
    try {
      response = await fetch(input.url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; nim-code-web/1.0)',
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,text/plain;q=0.8,*/*;q=0.7',
        },
        signal: AbortSignal.timeout(30_000),
      })
    } catch (err: unknown) {
      const e = err as { message?: string; name?: string }
      const errorMsg = e.name === 'TimeoutError'
        ? `Request timed out fetching ${input.url}`
        : `Network error fetching ${input.url}: ${e.message}`

      context.emitEvent({
        type: 'tool_call_result',
        toolCallId: context.currentToolCallId,
        toolName: 'WebFetch',
        output: { error: errorMsg },
        isError: true,
        durationMs: 0,
      })

      return { type: 'error', error: errorMsg, recoverable: true }
    }

    if (!response.ok) {
      const errorMsg = `HTTP ${response.status} ${response.statusText} from ${input.url}`

      context.emitEvent({
        type: 'tool_call_result',
        toolCallId: context.currentToolCallId,
        toolName: 'WebFetch',
        output: { error: errorMsg, status: response.status },
        isError: true,
        durationMs: 0,
      })

      return { type: 'error', error: errorMsg, recoverable: response.status < 500 }
    }

    let rawBody: string
    try {
      rawBody = await response.text()
    } catch (err: unknown) {
      const e = err as { message?: string }
      const errorMsg = `Failed to read response body: ${e.message}`

      context.emitEvent({
        type: 'tool_call_result',
        toolCallId: context.currentToolCallId,
        toolName: 'WebFetch',
        output: { error: errorMsg },
        isError: true,
        durationMs: 0,
      })

      return { type: 'error', error: errorMsg, recoverable: true }
    }

    const contentType = response.headers.get('content-type') ?? ''
    const isHtml = contentType.includes('text/html') || contentType.includes('application/xhtml')

    let text = isHtml ? htmlToText(rawBody) : rawBody

    let truncated = false
    if (text.length > MAX_OUTPUT_CHARS) {
      text = text.slice(0, MAX_OUTPUT_CHARS) + '\n\n[Content truncated]'
      truncated = true
    }

    const promptNote = input.prompt
      ? `\n\n[Extraction hint: ${input.prompt}]\n\n`
      : ''

    const output = `URL: ${input.url}\n${promptNote}${text}`

    context.emitEvent({
      type: 'tool_call_result',
      toolCallId: context.currentToolCallId,
      toolName: 'WebFetch',
      output: {
        url: input.url,
        status: response.status,
        contentType,
        chars: text.length,
        truncated,
      },
      isError: false,
      durationMs: 0,
    })

    return {
      type: 'success',
      output,
      summary: `Fetched ${input.url} (${text.length.toLocaleString()} chars${truncated ? ', truncated' : ''})`,
    }
  },

  checkPermissions: async () => ({ allowed: true, risk: 'low' }),
  isReadOnly: () => true,
  isDestructive: () => false,
  isConcurrencySafe: () => true,
  maxResultSizeChars: MAX_OUTPUT_CHARS,

  prompt: () => `## WebFetch Tool
Fetch the text content of any public URL.

- HTML pages are converted to readable plain text (scripts/styles stripped, tags removed)
- Responses are truncated at 50,000 characters
- Use the optional \`prompt\` field to hint at what information you need (e.g. "find the version number")
- Times out after 30 seconds`,

  describeInvocation: (input) =>
    `Fetching ${input.url}${input.prompt ? ` (hint: ${input.prompt})` : ''}`,
})
