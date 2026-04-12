import fs from 'node:fs'
import path from 'node:path'
import { z } from 'zod'
import { buildTool } from '../Tool'

export const FileEditTool = buildTool({
  name: 'Edit',
  synopsis: 'Replace exact text in a file (string replacement)',
  icon: '✏️',
  category: 'filesystem',

  inputSchema: z.object({
    file_path: z.string().describe('Path to the file to edit'),
    old_string: z.string().describe('The exact string to find and replace. Must be unique in the file.'),
    new_string: z.string().describe('The string to replace it with'),
    replace_all: z.boolean().optional().describe('Replace all occurrences (default: false — only replaces first)'),
  }),

  async call(input, context) {
    const filePath = path.isAbsolute(input.file_path)
      ? input.file_path
      : path.resolve(context.workingDir, input.file_path)

    context.emitEvent({
      type: 'tool_call_start',
      toolCallId: context.currentToolCallId,
      toolName: 'Edit',
      input: {
        file_path: input.file_path,
        preview: `${input.old_string.slice(0, 40)} → ${input.new_string.slice(0, 40)}`,
      },
    })

    try {
      if (!fs.existsSync(filePath)) {
        return { type: 'error', error: `File not found: ${filePath}`, recoverable: true }
      }

      const content = fs.readFileSync(filePath, 'utf-8')
      const occurrences = countOccurrences(content, input.old_string)

      if (occurrences === 0) {
        return {
          type: 'error',
          error: `String not found in file: ${input.file_path}\n\nCould not find:\n${input.old_string.slice(0, 200)}`,
          recoverable: true,
        }
      }

      if (occurrences > 1 && !input.replace_all) {
        return {
          type: 'error',
          error: `Found ${occurrences} occurrences of the string. Use replace_all: true to replace all, or provide more context to make it unique.`,
          recoverable: true,
        }
      }

      let newContent: string
      if (input.replace_all) {
        newContent = content.split(input.old_string).join(input.new_string)
      } else {
        newContent = content.replace(input.old_string, input.new_string)
      }

      fs.writeFileSync(filePath, newContent, 'utf-8')

      const replacedCount = input.replace_all ? occurrences : 1

      context.emitEvent({
        type: 'tool_call_result',
        toolCallId: context.currentToolCallId,
        toolName: 'Edit',
        output: {
          path: filePath,
          replacedCount,
          diff: generateInlineDiff(input.old_string, input.new_string),
        },
        isError: false,
        durationMs: 0,
      })

      return {
        type: 'success',
        output: `Successfully edited ${path.relative(context.workingDir, filePath)}. Replaced ${replacedCount} occurrence${replacedCount > 1 ? 's' : ''}.`,
        summary: `Edited ${path.basename(filePath)}`,
      }
    } catch (err: unknown) {
      const e = err as { message?: string }
      context.emitEvent({
        type: 'tool_call_result',
        toolCallId: context.currentToolCallId,
        toolName: 'Edit',
        output: { error: e.message },
        isError: true,
        durationMs: 0,
      })
      return { type: 'error', error: `Error editing file: ${e.message}`, recoverable: true }
    }
  },

  async checkPermissions(input, context) {
    if (context.permissionMode === 'bypass') {
      return { allowed: true, risk: 'medium' }
    }
    if (context.permissionMode === 'auto') {
      return { allowed: true, risk: 'low' }
    }
    const decision = await context.requestPermission({
      toolName: 'Edit',
      description: `Edit ${input.file_path}`,
      risk: 'low',
      filePath: input.file_path,
      input: { file_path: input.file_path },
    })
    return { allowed: decision.granted, alwaysAllow: decision.permanent, risk: 'low' }
  },

  isReadOnly: () => false,
  isDestructive: () => false,
  isConcurrencySafe: () => false,
  maxResultSizeChars: 50_000,

  prompt: () => `## Edit Tool
Make targeted string replacements in files. The old_string must match exactly (including whitespace and indentation).

Rules:
- old_string must be unique in the file, or use replace_all: true
- Always read the file first to get the exact current content
- Preserve indentation and formatting exactly
- For multiple changes to the same file, make one Edit call per change`,

  describeInvocation: (input) =>
    `Editing ${input.file_path}: "${input.old_string.slice(0, 30)}" → "${input.new_string.slice(0, 30)}"`,
})

// ── Helpers ────────────────────────────────────────────────────────────────────

function countOccurrences(haystack: string, needle: string): number {
  if (needle.length === 0) return 0
  let count = 0
  let pos = 0
  while ((pos = haystack.indexOf(needle, pos)) !== -1) {
    count++
    pos += needle.length
  }
  return count
}

function generateInlineDiff(oldStr: string, newStr: string): string {
  const oldLines = oldStr.split('\n').map(l => `- ${l}`)
  const newLines = newStr.split('\n').map(l => `+ ${l}`)
  return [...oldLines, ...newLines].join('\n')
}
