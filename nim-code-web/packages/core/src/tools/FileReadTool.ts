import fs from 'node:fs'
import path from 'node:path'
import { z } from 'zod'
import { buildTool } from '../Tool'

const MAX_FILE_CHARS = 200_000
const MAX_LINES_DEFAULT = 2000

function readLines(content: string, offset?: number, limit?: number): string {
  const lines = content.split('\n')
  const start = (offset ?? 0)
  const end = limit != null ? start + limit : Math.min(start + MAX_LINES_DEFAULT, lines.length)
  const slice = lines.slice(start, end)
  return slice.map((line, i) => `${start + i + 1}\t${line}`).join('\n')
}

export const FileReadTool = buildTool({
  name: 'Read',
  synopsis: 'Read the contents of a file',
  icon: '📄',
  category: 'filesystem',

  inputSchema: z.object({
    file_path: z.string().describe('Absolute or relative path to the file to read'),
    offset: z.number().int().nonnegative().optional().describe('Line number to start reading from (0-indexed)'),
    limit: z.number().int().positive().optional().describe('Maximum number of lines to read'),
  }),

  async call(input, context) {
    const filePath = path.isAbsolute(input.file_path)
      ? input.file_path
      : path.resolve(context.workingDir, input.file_path)

    context.emitEvent({
      type: 'tool_call_start',
      toolCallId: context.currentToolCallId,
      toolName: 'Read',
      input: { file_path: input.file_path },
    })

    try {
      const stat = fs.statSync(filePath)

      if (stat.isDirectory()) {
        // For directories, list contents
        const entries = fs.readdirSync(filePath, { withFileTypes: true })
        const listing = entries
          .map(e => `${e.isDirectory() ? 'd' : '-'} ${e.name}`)
          .join('\n')

        context.emitEvent({
          type: 'tool_call_result',
          toolCallId: context.currentToolCallId,
          toolName: 'Read',
          output: { type: 'directory', path: filePath, entries: entries.length },
          isError: false,
          durationMs: 0,
        })

        return {
          type: 'success',
          output: `Directory listing for ${filePath}:\n${listing}`,
          summary: `Listed ${entries.length} entries in ${path.basename(filePath)}/`,
        }
      }

      let content = fs.readFileSync(filePath, 'utf-8')

      // Truncate if too large
      if (content.length > MAX_FILE_CHARS && !input.offset && !input.limit) {
        content = content.slice(0, MAX_FILE_CHARS) +
          `\n\n[File truncated — ${content.length} chars total. Use offset/limit to read specific sections.]`
      }

      const result = readLines(content, input.offset, input.limit)
      const lineCount = content.split('\n').length

      context.emitEvent({
        type: 'tool_call_result',
        toolCallId: context.currentToolCallId,
        toolName: 'Read',
        output: { path: filePath, lines: lineCount, size: stat.size },
        isError: false,
        durationMs: 0,
      })

      return {
        type: 'success',
        output: result,
        summary: `${path.relative(context.workingDir, filePath)} (${lineCount} lines)`,
      }
    } catch (err: unknown) {
      const e = err as { message?: string; code?: string }
      const errorMsg = e.code === 'ENOENT'
        ? `File not found: ${filePath}`
        : e.code === 'EACCES'
          ? `Permission denied: ${filePath}`
          : `Error reading file: ${e.message}`

      context.emitEvent({
        type: 'tool_call_result',
        toolCallId: context.currentToolCallId,
        toolName: 'Read',
        output: { error: errorMsg },
        isError: true,
        durationMs: 0,
      })

      return { type: 'error', error: errorMsg, recoverable: true }
    }
  },

  checkPermissions: async () => ({ allowed: true, risk: 'low' }),
  isReadOnly: () => true,
  isDestructive: () => false,
  isConcurrencySafe: () => true,
  maxResultSizeChars: MAX_FILE_CHARS,

  prompt: () => `## Read Tool
Read files from the filesystem. Returns file contents with line numbers (format: "lineNumber\\tcontent").

- Use offset and limit to read large files in chunks
- Can also list directory contents when given a directory path
- Automatically truncates files over 200k characters`,

  describeInvocation: (input) => {
    const parts = [`Reading ${input.file_path}`]
    if (input.offset != null) parts.push(`from line ${input.offset + 1}`)
    if (input.limit != null) parts.push(`(${input.limit} lines)`)
    return parts.join(' ')
  },
})
