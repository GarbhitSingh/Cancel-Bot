import fs from 'node:fs'
import path from 'node:path'
import { z } from 'zod'
import { buildTool } from '../Tool'

export const FileWriteTool = buildTool({
  name: 'Write',
  synopsis: 'Write or overwrite a file with new content',
  icon: '💾',
  category: 'filesystem',

  inputSchema: z.object({
    file_path: z.string().describe('Path to the file to write'),
    content: z.string().describe('The full content to write to the file'),
  }),

  async call(input, context) {
    const filePath = path.isAbsolute(input.file_path)
      ? input.file_path
      : path.resolve(context.workingDir, input.file_path)

    const isNewFile = !fs.existsSync(filePath)

    context.emitEvent({
      type: 'tool_call_start',
      toolCallId: context.currentToolCallId,
      toolName: 'Write',
      input: { file_path: input.file_path, isNewFile },
    })

    try {
      // Ensure parent directory exists
      fs.mkdirSync(path.dirname(filePath), { recursive: true })
      fs.writeFileSync(filePath, input.content, 'utf-8')

      const lineCount = input.content.split('\n').length

      context.emitEvent({
        type: 'tool_call_result',
        toolCallId: context.currentToolCallId,
        toolName: 'Write',
        output: { path: filePath, lines: lineCount, isNewFile },
        isError: false,
        durationMs: 0,
      })

      return {
        type: 'success',
        output: `${isNewFile ? 'Created' : 'Wrote'} ${path.relative(context.workingDir, filePath)} (${lineCount} lines)`,
        summary: `${isNewFile ? 'Created' : 'Wrote'} ${path.basename(filePath)}`,
      }
    } catch (err: unknown) {
      const e = err as { message?: string }
      context.emitEvent({
        type: 'tool_call_result',
        toolCallId: context.currentToolCallId,
        toolName: 'Write',
        output: { error: e.message },
        isError: true,
        durationMs: 0,
      })
      return { type: 'error', error: `Error writing file: ${e.message}`, recoverable: true }
    }
  },

  async checkPermissions(input, context) {
    if (context.permissionMode === 'bypass' || context.permissionMode === 'auto') {
      return { allowed: true, risk: 'low' }
    }
    const exists = fs.existsSync(path.resolve(context.workingDir, input.file_path))
    const decision = await context.requestPermission({
      toolName: 'Write',
      description: `${exists ? 'Overwrite' : 'Create'} ${input.file_path}`,
      risk: exists ? 'medium' : 'low',
      filePath: input.file_path,
      input: { file_path: input.file_path },
    })
    return { allowed: decision.granted, alwaysAllow: decision.permanent, risk: 'low' }
  },

  isReadOnly: () => false,
  isDestructive: () => false,
  isConcurrencySafe: () => false,
  maxResultSizeChars: 10_000,

  prompt: () => `## Write Tool
Create a new file or completely overwrite an existing file.
Use Edit for targeted changes — use Write only for new files or complete rewrites.`,

  describeInvocation: (input) =>
    `Writing ${input.file_path} (${input.content.split('\n').length} lines)`,
})
