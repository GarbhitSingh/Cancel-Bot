import { z } from 'zod'
import { buildTool } from '../Tool'

/**
 * AskUserQuestion — prompts the user with a question and waits for input.
 * In the web app this is handled via the SSE permission_request + resolution flow.
 */
export const AskUserQuestionTool = buildTool({
  name: 'AskUserQuestion',
  synopsis: 'Ask the user a clarifying question and wait for their response',
  icon: '❓',
  category: 'utility',

  inputSchema: z.object({
    question: z.string().describe('The question to ask the user'),
    options: z.array(z.string()).optional().describe('Optional list of choices for the user'),
  }),

  async call(input, context) {
    // We use the permission system to surface the question to the user
    const decision = await context.requestPermission({
      toolName: 'AskUserQuestion',
      description: input.question,
      risk: 'low',
      input: { question: input.question, options: input.options },
    })

    if (!decision.granted) {
      return {
        type: 'success',
        output: '[User declined to answer]',
        summary: 'Question declined',
      }
    }

    // The user answer comes back via the permission decision notes
    // For now, return a placeholder — in Phase 2+ a dedicated answer mechanism is added
    return {
      type: 'success',
      output: '[User confirmed — please proceed based on context]',
      summary: 'User responded',
    }
  },

  prompt: () => `## AskUserQuestion
Ask the user a clarifying question when you need more information.
Use this when:
- Requirements are ambiguous
- You need to choose between two valid approaches
- You need the user to confirm a risky or irreversible action

Do NOT use this for things you can figure out yourself.`,

  describeInvocation: (input) => input.question.slice(0, 80),
  checkPermissions: async () => ({ allowed: true, risk: 'low' }),
  isReadOnly: () => true,
  isConcurrencySafe: () => false,
  maxResultSizeChars: 5_000,
})
