import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import type { AppSSEEvent, TodoItem } from '@nim-code/shared'
import { buildTool } from '../Tool'

const todoStatusSchema = z.enum(['pending', 'in_progress', 'completed'])

const todoInputSchema = z.object({
  todos: z.array(
    z.object({
      content: z.string().min(1).describe('The todo item text'),
      status: todoStatusSchema.describe('Current status of the todo'),
      activeForm: z.string().optional().describe('Present-continuous form shown while in progress (e.g. "Running tests")'),
    }),
  ).describe('The complete list of todos to set for this session'),
})

type TodoWriteInput = z.infer<typeof todoInputSchema>

export const TodoWriteTool = buildTool<TodoWriteInput>({
  name: 'TodoWrite',
  synopsis: 'Create or replace the session todo list',
  icon: '✅',
  category: 'utility',

  inputSchema: todoInputSchema,

  async call(input, context) {
    context.emitEvent({
      type: 'tool_call_start',
      toolCallId: context.currentToolCallId,
      toolName: 'TodoWrite',
      input: { count: input.todos.length },
    })

    const todos: TodoItem[] = input.todos.map((t) => ({
      id: randomUUID(),
      content: t.content,
      status: t.status,
      ...(t.activeForm !== undefined ? { activeForm: t.activeForm } : {}),
    }))

    // Update session todos if the context supports it
    context.setTodos?.(todos)

    // Emit a todo_updated SSE event so the client can update the UI
    const todoUpdatedEvent: AppSSEEvent = {
      type: 'todo_updated',
      todos,
    }
    context.emitEvent(todoUpdatedEvent)

    // Count by status
    const counts = {
      pending: todos.filter((t) => t.status === 'pending').length,
      in_progress: todos.filter((t) => t.status === 'in_progress').length,
      completed: todos.filter((t) => t.status === 'completed').length,
    }

    const statusSummary = [
      counts.pending > 0 ? `${counts.pending} pending` : '',
      counts.in_progress > 0 ? `${counts.in_progress} in progress` : '',
      counts.completed > 0 ? `${counts.completed} completed` : '',
    ]
      .filter(Boolean)
      .join(', ')

    const message = `Todo list updated: ${todos.length} item${todos.length !== 1 ? 's' : ''} (${statusSummary || 'none'}).`

    context.emitEvent({
      type: 'tool_call_result',
      toolCallId: context.currentToolCallId,
      toolName: 'TodoWrite',
      output: { total: todos.length, ...counts },
      isError: false,
      durationMs: 0,
    })

    return {
      type: 'success',
      output: message,
      summary: `${todos.length} todo${todos.length !== 1 ? 's' : ''} — ${statusSummary || 'empty'}`,
    }
  },

  checkPermissions: async () => ({ allowed: true, risk: 'low' }),
  isReadOnly: () => false,
  isDestructive: () => false,
  isConcurrencySafe: () => false,
  maxResultSizeChars: 10_000,

  prompt: () => `## TodoWrite Tool
Create or replace the session's todo list. Provide the *complete* list every time — this is not additive.

Status values:
- \`pending\`: not yet started
- \`in_progress\`: actively being worked on (limit to one at a time)
- \`completed\`: finished

Use \`activeForm\` to supply a present-continuous label shown in the UI while a task is in progress (e.g. "Running tests").`,

  describeInvocation: (input) => {
    const n = input.todos.length
    return `Writing ${n} todo item${n !== 1 ? 's' : ''}`
  },
})
