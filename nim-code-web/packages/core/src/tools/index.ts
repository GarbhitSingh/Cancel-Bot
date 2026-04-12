import type { Tool } from '../Tool'
import { BashTool } from './BashTool'
import { FileReadTool } from './FileReadTool'
import { FileEditTool } from './FileEditTool'
import { FileWriteTool } from './FileWriteTool'
import { GlobTool } from './GlobTool'
import { GrepTool } from './GrepTool'
import { WebFetchTool } from './WebFetchTool'
import { TodoWriteTool } from './TodoWriteTool'
import { AskUserQuestionTool } from './AskUserQuestionTool'

export {
  BashTool,
  FileReadTool,
  FileEditTool,
  FileWriteTool,
  GlobTool,
  GrepTool,
  WebFetchTool,
  TodoWriteTool,
  AskUserQuestionTool,
}

/**
 * Returns all tools registered for the agent.
 */
export function getAllTools(): Tool[] {
  return [
    BashTool,
    FileReadTool,
    FileEditTool,
    FileWriteTool,
    GlobTool,
    GrepTool,
    WebFetchTool,
    TodoWriteTool,
    AskUserQuestionTool,
  ]
}
