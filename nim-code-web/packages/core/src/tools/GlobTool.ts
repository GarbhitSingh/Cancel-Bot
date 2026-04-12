import { glob } from 'glob'
import path from 'node:path'
import { z } from 'zod'
import { buildTool } from '../Tool'

const MAX_RESULTS = 500

export const GlobTool = buildTool({
  name: 'Glob',
  synopsis: 'Find files matching a glob pattern',
  icon: '🔍',
  category: 'filesystem',

  inputSchema: z.object({
    pattern: z.string().describe('Glob pattern (e.g. "**/*.ts", "src/**/*.tsx")'),
    path: z.string().optional().describe('Directory to search in (default: working directory)'),
  }),

  async call(input, context) {
    const searchDir = input.path
      ? path.isAbsolute(input.path) ? input.path : path.resolve(context.workingDir, input.path)
      : context.workingDir

    context.emitEvent({
      type: 'tool_call_start',
      toolCallId: context.currentToolCallId,
      toolName: 'Glob',
      input: { pattern: input.pattern, path: searchDir },
    })

    try {
      const allMatches = await glob(input.pattern, {
        cwd: searchDir,
        nodir: false,
        follow: false,
        mark: false,
      })

      const matches = allMatches.slice(0, MAX_RESULTS)
      matches.sort()

      const output = matches.length === 0
        ? `No files found matching: ${input.pattern}`
        : matches.join('\n') + (matches.length >= MAX_RESULTS ? `\n\n[Showing first ${MAX_RESULTS} results]` : '')

      context.emitEvent({
        type: 'tool_call_result',
        toolCallId: context.currentToolCallId,
        toolName: 'Glob',
        output: { matchCount: matches.length, pattern: input.pattern },
        isError: false,
        durationMs: 0,
      })

      return {
        type: 'success',
        output,
        summary: `Found ${matches.length} file${matches.length !== 1 ? 's' : ''} matching ${input.pattern}`,
      }
    } catch (err: unknown) {
      const e = err as { message?: string }
      return { type: 'error', error: `Glob error: ${e.message}`, recoverable: true }
    }
  },

  checkPermissions: async () => ({ allowed: true, risk: 'low' }),
  isReadOnly: () => true,
  isDestructive: () => false,
  isConcurrencySafe: () => true,
  maxResultSizeChars: 50_000,

  prompt: () => `## Glob Tool
Find files by name pattern using glob syntax. Returns matching file paths.

Examples:
- "**/*.ts" — all TypeScript files
- "src/**/*.tsx" — all TSX files in src/
- "*.json" — all JSON files in root
- "**/__tests__/**" — all test directories`,

  describeInvocation: (input) =>
    `Searching for ${input.pattern}${input.path ? ` in ${input.path}` : ''}`,
})
