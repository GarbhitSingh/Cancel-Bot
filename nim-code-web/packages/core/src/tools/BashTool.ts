import { exec } from 'node:child_process'
import { promisify } from 'node:util'
import { z } from 'zod'
import { buildTool } from '../Tool'

const execAsync = promisify(exec)

const MAX_OUTPUT_CHARS = 50_000
const DEFAULT_TIMEOUT_MS = 120_000

// Commands that are obviously read-only
const READ_ONLY_COMMANDS = new Set([
  'ls', 'cat', 'head', 'tail', 'grep', 'find', 'which', 'whereis',
  'echo', 'pwd', 'whoami', 'date', 'uname', 'df', 'du', 'ps',
  'env', 'printenv', 'history', 'man', 'less', 'more', 'wc',
  'diff', 'stat', 'file', 'type', 'git status', 'git log', 'git diff',
  'git branch', 'git show', 'git blame',
])

// Patterns that indicate a destructive/dangerous command
const DESTRUCTIVE_PATTERNS = [
  /\brm\s+-rf?\b/,
  /\bdd\b.*\bof=/,
  /\bmkfs\b/,
  /\bformat\b/,
  /\bshred\b/,
  /\b>\s*\/dev\//,
  /\bchmod\s+777\b/,
  /\bsudo\s+rm\b/,
  /\bdrop\s+database\b/i,
  /\btruncate\b.*\btable\b/i,
]

const HIGH_RISK_PATTERNS = [
  /\bsudo\b/,
  /\bcurl\b.*\|\s*(bash|sh)\b/,
  /\bwget\b.*\|\s*(bash|sh)\b/,
  /\beval\b/,
  /\bexec\b/,
  /\b>\s*~?\//,           // redirect to file in home/root
  /\bssh\b/,
  /\bnpm\s+(publish|unpublish)\b/,
  /\bgit\s+push\b/,
  /\bgit\s+force\b/,
  /\bgit\s+reset\b/,
]

function classifyCommand(command: string): 'read-only' | 'standard' | 'high-risk' | 'destructive' {
  const lower = command.toLowerCase().trim()

  if (DESTRUCTIVE_PATTERNS.some(p => p.test(command))) return 'destructive'
  if (HIGH_RISK_PATTERNS.some(p => p.test(command))) return 'high-risk'

  const firstWord = lower.split(/\s+/)[0] ?? ''
  if (READ_ONLY_COMMANDS.has(firstWord)) return 'read-only'

  return 'standard'
}

export const BashTool = buildTool({
  name: 'Bash',
  synopsis: 'Execute a bash command in the working directory',
  icon: '💻',
  category: 'shell',

  inputSchema: z.object({
    command: z.string().describe('The bash command to execute'),
    timeout: z.number().optional().describe('Timeout in milliseconds (default: 120000)'),
    description: z.string().optional().describe('Short description of what this command does'),
  }),

  async call(input, context) {
    const startTime = Date.now()

    // Emit start event
    context.emitEvent({
      type: 'tool_call_start',
      toolCallId: context.currentToolCallId,
      toolName: 'Bash',
      input: { command: input.command },
    })

    // Check abort
    if (context.abortController.signal.aborted) {
      return { type: 'error', error: 'Aborted by user' }
    }

    try {
      const { stdout, stderr } = await execAsync(input.command, {
        cwd: context.workingDir,
        timeout: input.timeout ?? DEFAULT_TIMEOUT_MS,
        maxBuffer: 10 * 1024 * 1024, // 10 MB
        shell: '/bin/bash',
        signal: context.abortController.signal,
      })

      const combined = [stdout?.trim(), stderr?.trim()].filter(Boolean).join('\n')
      const output = combined.length > MAX_OUTPUT_CHARS
        ? combined.slice(0, MAX_OUTPUT_CHARS) + `\n\n[Output truncated — ${combined.length} chars total]`
        : combined

      const duration = Date.now() - startTime
      context.emitEvent({
        type: 'tool_call_result',
        toolCallId: context.currentToolCallId,
        toolName: 'Bash',
        output: { stdout: stdout?.trim(), stderr: stderr?.trim() },
        isError: false,
        durationMs: duration,
      })

      return {
        type: 'success',
        output: output || '(no output)',
        summary: input.description ?? `$ ${input.command.slice(0, 60)}`,
      }
    } catch (err: unknown) {
      const e = err as { message?: string; stdout?: string; stderr?: string; code?: number | string }
      const errorOutput = [
        e.stdout?.trim() && `stdout: ${e.stdout.trim()}`,
        e.stderr?.trim() && `stderr: ${e.stderr.trim()}`,
        `exit code: ${e.code ?? 'unknown'}`,
      ].filter(Boolean).join('\n')

      const duration = Date.now() - startTime
      context.emitEvent({
        type: 'tool_call_result',
        toolCallId: context.currentToolCallId,
        toolName: 'Bash',
        output: { error: e.message, stderr: e.stderr },
        isError: true,
        durationMs: duration,
      })

      return {
        type: 'error',
        error: `Command failed: ${e.message}\n${errorOutput}`,
        recoverable: true,
      }
    }
  },

  async checkPermissions(input, context) {
    const classification = classifyCommand(input.command)

    if (classification === 'read-only') {
      return { allowed: true, risk: 'low' }
    }

    if (context.permissionMode === 'bypass') {
      return { allowed: true, risk: classification === 'destructive' ? 'critical' : 'medium' }
    }

    if (context.permissionMode === 'auto' && classification === 'standard') {
      return { allowed: true, risk: 'low' }
    }

    const risk = classification === 'destructive' ? 'critical'
      : classification === 'high-risk' ? 'high' : 'medium'

    const decision = await context.requestPermission({
      toolName: 'Bash',
      description: `Run: ${input.command}`,
      risk,
      command: input.command,
      input: { command: input.command },
    })

    return {
      allowed: decision.granted,
      alwaysAllow: decision.permanent,
      risk,
    }
  },

  isReadOnly: (input) => classifyCommand(input.command) === 'read-only',
  isDestructive: (input) => classifyCommand(input.command) === 'destructive',
  isConcurrencySafe: () => false,
  maxResultSizeChars: MAX_OUTPUT_CHARS,

  prompt: () => `## Bash Tool
Run shell commands in the working directory. Use for: running tests, building projects, git operations, file operations, installing packages, or any shell task.

Guidelines:
- Prefer running one command at a time for clarity
- Use && to chain commands that depend on each other
- Capture output rather than opening interactive programs
- Check exit codes when important (command || echo "failed")`,

  describeInvocation: (input) => `$ ${input.command.slice(0, 80)}${input.command.length > 80 ? '…' : ''}`,
})
