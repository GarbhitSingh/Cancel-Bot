import { exec } from 'node:child_process'
import { promisify } from 'node:util'
import path from 'node:path'
import { z } from 'zod'
import { buildTool } from '../Tool'

const execAsync = promisify(exec)
const MAX_OUTPUT_CHARS = 50_000

async function getRipgrepPath(): Promise<string> {
  // Try system ripgrep first
  try {
    await execAsync('rg --version')
    return 'rg'
  } catch {
    // Fall back to grep
    return 'grep -r'
  }
}

export const GrepTool = buildTool({
  name: 'Grep',
  synopsis: 'Search file contents using regular expressions',
  icon: '🔎',
  category: 'filesystem',

  inputSchema: z.object({
    pattern: z.string().describe('Regular expression pattern to search for'),
    path: z.string().optional().describe('File or directory to search (default: working directory)'),
    glob: z.string().optional().describe('File glob filter (e.g. "*.ts", "**/*.tsx")'),
    output_mode: z.enum(['content', 'files_with_matches', 'count']).optional()
      .describe('Output format (default: files_with_matches)'),
    '-i': z.boolean().optional().describe('Case insensitive search'),
    '-n': z.boolean().optional().describe('Show line numbers'),
    '-A': z.number().int().optional().describe('Lines of context after match'),
    '-B': z.number().int().optional().describe('Lines of context before match'),
    '-C': z.number().int().optional().describe('Lines of context around match'),
  }),

  async call(input, context) {
    const searchPath = input.path
      ? path.isAbsolute(input.path) ? input.path : path.resolve(context.workingDir, input.path)
      : context.workingDir

    context.emitEvent({
      type: 'tool_call_start',
      toolCallId: context.currentToolCallId,
      toolName: 'Grep',
      input: { pattern: input.pattern, path: input.path },
    })

    try {
      const rgPath = await getRipgrepPath()
      const isRipgrep = rgPath === 'rg'

      const args: string[] = [rgPath]

      if (isRipgrep) {
        // Ripgrep flags
        const outputMode = input.output_mode ?? 'files_with_matches'
        if (outputMode === 'files_with_matches') args.push('-l')
        else if (outputMode === 'count') args.push('--count')
        else {
          // content
          if (input['-n'] !== false) args.push('-n')
        }

        if (input['-i']) args.push('-i')
        if (input['-A']) args.push(`-A${input['-A']}`)
        if (input['-B']) args.push(`-B${input['-B']}`)
        if (input['-C']) args.push(`-C${input['-C']}`)
        if (input.glob) args.push(`--glob=${input.glob}`)
        args.push('--no-heading')
        args.push(JSON.stringify(input.pattern))
        args.push(searchPath)
      } else {
        // Fallback grep
        args.push('-r')
        if (input['-i']) args.push('-i')
        if (input['-n'] !== false) args.push('-n')
        if (input.output_mode === 'files_with_matches') args.push('-l')
        if (input.output_mode === 'count') args.push('-c')
        args.push(JSON.stringify(input.pattern))
        args.push(searchPath)
      }

      const { stdout, stderr } = await execAsync(args.join(' '), {
        cwd: context.workingDir,
        maxBuffer: 10 * 1024 * 1024,
      })

      const output = (stdout || stderr || 'No matches found').slice(0, MAX_OUTPUT_CHARS)
      const matchLines = stdout.split('\n').filter(Boolean).length

      context.emitEvent({
        type: 'tool_call_result',
        toolCallId: context.currentToolCallId,
        toolName: 'Grep',
        output: { matchCount: matchLines, pattern: input.pattern },
        isError: false,
        durationMs: 0,
      })

      return {
        type: 'success',
        output: output || 'No matches found',
        summary: `${matchLines} match${matchLines !== 1 ? 'es' : ''} for "${input.pattern}"`,
      }
    } catch (err: unknown) {
      const e = err as { message?: string; code?: number }
      // Exit code 1 = no matches (not an error)
      if (e.code === 1) {
        context.emitEvent({
          type: 'tool_call_result',
          toolCallId: context.currentToolCallId,
          toolName: 'Grep',
          output: { matchCount: 0 },
          isError: false,
          durationMs: 0,
        })
        return { type: 'success', output: 'No matches found', summary: 'No matches found' }
      }
      return { type: 'error', error: `Grep error: ${e.message}`, recoverable: true }
    }
  },

  checkPermissions: async () => ({ allowed: true, risk: 'low' }),
  isReadOnly: () => true,
  isDestructive: () => false,
  isConcurrencySafe: () => true,
  maxResultSizeChars: MAX_OUTPUT_CHARS,

  prompt: () => `## Grep Tool
Search file contents using regular expressions (powered by ripgrep).

Output modes:
- files_with_matches (default): just the file paths
- content: matching lines with optional context
- count: match counts per file`,

  describeInvocation: (input) =>
    `Searching for "${input.pattern}"${input.path ? ` in ${input.path}` : ''}${input.glob ? ` (${input.glob})` : ''}`,
})
