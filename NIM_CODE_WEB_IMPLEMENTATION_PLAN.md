# NIM Code Web — Complete Implementation Plan
## Claude Code CLI → Full Web App Agent (NVIDIA NIM API)

**Document Version:** 1.0  
**Date:** 2026-04-11  
**Source Analyzed:** Claude Code CLI (`fugtailer/Claude-Code-CLI-src`)  
**Target:** Full-featured browser-based AI coding agent backed by NVIDIA NIM API  
**NVIDIA API Key:** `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`

---

## Table of Contents

1. [Executive Summary](#1-executive-summary)
2. [Source Analysis Findings](#2-source-analysis-findings)
3. [NVIDIA NIM API — Confirmed Capabilities](#3-nvidia-nim-api--confirmed-capabilities)
4. [Architecture Design](#4-architecture-design)
5. [Technology Stack](#5-technology-stack)
6. [Module-by-Module Conversion Map](#6-module-by-module-conversion-map)
7. [Project Structure](#7-project-structure)
8. [Phase-by-Phase Build Plan](#8-phase-by-phase-build-plan)
9. [NIM Model Tier System](#9-nim-model-tier-system)
10. [API Layer Design](#10-api-layer-design)
11. [Tool System Design](#11-tool-system-design)
12. [Conversation Engine Design](#12-conversation-engine-design)
13. [Web UI Design](#13-web-ui-design)
14. [Session & Persistence Design](#14-session--persistence-design)
15. [Permission System Design](#15-permission-system-design)
16. [Features Included vs Adapted vs Dropped](#16-features-included-vs-adapted-vs-dropped)
17. [Risk Register](#17-risk-register)
18. [Implementation Checklist](#18-implementation-checklist)

---

## 1. Executive Summary

We are converting Claude Code — Anthropic's terminal-based AI coding agent — into a full
browser-based web application backed by NVIDIA NIM's OpenAI-compatible API. The app retains
ALL core capabilities of the original:

- **Multi-turn streaming conversations** with tool execution
- **Full tool suite** (file read/write/edit, bash, grep, glob, web fetch/search, agents, etc.)
- **Permission system** (ask/auto/bypass per tool)
- **Session persistence** and resume
- **Multi-agent / swarm** coordination
- **Hooks system** (pre/post tool lifecycle)
- **MCP** (Model Context Protocol) support
- **Slash commands** adapted as chat commands + UI
- **Auto-compact** when context is full
- **Cost and token tracking**

The Anthropic SDK and all its beta-specific features are replaced with NVIDIA NIM's
OpenAI-compatible API. The terminal UI (custom Ink fork) is replaced with a modern React
web application.

---

## 2. Source Analysis Findings

### 2.1 Codebase Metrics

| Metric | Value |
|--------|-------|
| Total source files | ~600+ TypeScript/TSX files |
| Total source size | ~7MB+ of TypeScript |
| Largest file | `src/screens/REPL.tsx` — 895KB (full terminal REPL) |
| Core engine files | `query.ts` (68KB), `QueryEngine.ts` (46KB), `main.tsx` (803KB) |
| Tool implementations | 30+ individual tools |
| UI components | 60+ React (Ink) components |
| Custom Ink fork | ~100 files, complete terminal renderer |

### 2.2 Anthropic-Specific Code — All Locations

| Location | What it does | Conversion needed |
|----------|-------------|-------------------|
| `src/services/api/client.ts` | `getAnthropicClient()` — SDK factory | **Replace with NIM client** |
| `src/services/api/claude.ts` | `queryModelWithStreaming()` — main API call | **Replace with OpenAI-format streaming** |
| `src/utils/api.ts` | `toolToAPISchema()` — converts Tool → BetaToolUnion | **Replace with OpenAI function format** |
| `src/utils/api.ts` | `injectPromptCaching()` — cache_control blocks | **Remove (NIM doesn't support)** |
| `src/utils/api.ts` | `messageToParam()` — converts messages | **Replace with OpenAI message format** |
| `src/utils/auth.ts` | `getAnthropicApiKey()`, OAuth, keychain | **Replace with NIM API key resolver** |
| `src/utils/model/model.ts` | All Anthropic model IDs and logic | **Replace with NIM model catalog** |
| `src/utils/model/configs.ts` | claude-* model config objects | **Replace with NIM model configs** |
| `src/utils/model/modelCost.ts` | Anthropic pricing tables | **Replace with NIM pricing** |
| `src/constants/betas.ts` | 20+ Anthropic beta header strings | **Remove entirely** |
| `src/constants/product.ts` | "Claude Code", "Anthropic" strings | **Rebrand to NIM Code** |
| `src/constants/oauth.ts` | Anthropic OAuth endpoints | **Remove (use API key only)** |
| Various | `BetaMessage`, `BetaUsage` SDK types | **Replace with OpenAI types** |

### 2.3 What the CLI Currently Does (Full Feature List)

**Conversation Engine:**
- Multi-turn streaming with tool use loops
- Interleaved thinking/reasoning support
- Adaptive thinking budget
- Auto-compact: summarize when context reaches ~80% capacity
- Message history persistence (JSONL files)
- Session resume from any previous conversation
- Token budget tracking per turn
- Max output token recovery (automatic retry with increased budget)
- Stop hooks (custom stop conditions)

**Tool System (30+ tools):**
- BashTool — shell command execution (160KB+ of security logic)
- FileReadTool — file reading with PDF, image, range support
- FileEditTool — exact string replacement in files
- FileWriteTool — create/overwrite files
- GlobTool — file pattern matching
- GrepTool — ripgrep-powered content search
- NotebookEditTool — Jupyter notebook cell editing
- WebFetchTool — URL fetching → markdown
- WebSearchTool — web search integration
- AgentTool — spawn sub-agents with full tool context
- AskUserQuestionTool — structured question presentation
- EnterPlanModeTool / ExitPlanModeTool — planning workflow
- TodoWriteTool — structured task tracking
- SkillTool — reusable prompt workflows
- ConfigTool — read/write app configuration
- LSPTool — Language Server Protocol integration
- TaskCreateTool / TaskGetTool / TaskUpdateTool / TaskListTool / TaskStopTool — background task mgmt
- TaskOutputTool — read background task output
- SendMessageTool — inter-agent messaging
- BriefTool — file/attachment upload to agent
- EnterWorktreeTool / ExitWorktreeTool — git worktree management
- ToolSearchTool — semantic tool discovery
- MCPTool — dynamic MCP server tools
- ListMcpResourcesTool / ReadMcpResourceTool — MCP resource access
- PowerShellTool — Windows PowerShell (Windows only)
- SleepTool — pause execution
- CronCreateTool / CronDeleteTool / CronListTool — scheduled tasks
- REPLTool — code REPL execution

**Permission System:**
- Per-tool allow/deny/ask rules
- Auto-approve classifier (bash safety analysis, path safety)
- File system path rules (allowed dirs, denied patterns)
- Bypass permissions mode
- Permission persistence in config

**Multi-Agent / Swarm:**
- In-process agent spawning
- Agent permission delegation
- Cross-agent messaging (SendMessage)
- Coordinator mode for agent orchestration
- Team creation/deletion

**MCP (Model Context Protocol):**
- Connect to external MCP servers (stdio, websocket, HTTP)
- Expose MCP tools to the model
- MCP resource access

**Hooks:**
- PreToolUse / PostToolUse hooks
- SessionStart / Stop hooks
- HTTP hooks, shell hooks, prompt hooks
- Agent hooks

**Session Management:**
- Per-session ID (UUID)
- Transcript saved as JSONL
- Session resume
- Conversation compaction with boundary markers
- File state cache (avoid re-reading unchanged files)

**UI:**
- Full terminal REPL with vim mode
- Slash commands (60+)
- Arrow key history navigation
- Typeahead/autocomplete
- Syntax highlighted code blocks
- Diff visualization
- Markdown rendering
- Real-time streaming display
- Token/cost status bar
- Model picker
- Settings UI
- Multi-agent status display

---

## 3. NVIDIA NIM API — Confirmed Capabilities

### 3.1 API Testing Results

All tests performed with key: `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`

**Base URL:** `https://integrate.api.nvidia.com/v1`  
**Protocol:** OpenAI-compatible REST API

**Tool Calling — Live-Tested Results (All tests performed with your key):**

| Model ID | Tool Calling | Streaming | Best For |
|----------|-------------|-----------|----------|
| `nvidia/llama-3.1-nemotron-ultra-253b-v1` | ✅ **Confirmed** | ✅ | Primary flagship — most capable |
| `nvidia/llama-3.3-nemotron-super-49b-v1` | ✅ **Confirmed** | ✅ | Fast balanced |
| `nvidia/llama-3.3-nemotron-super-49b-v1.5` | ✅ Expected | ✅ | Fast balanced (latest) |
| `qwen/qwen3-coder-480b-a35b-instruct` | ✅ **Confirmed** | ✅ | Code-specialist |
| `meta/llama-3.3-70b-instruct` | ✅ **Confirmed** | ✅ | Fast & cheap |
| `meta/llama-3.1-405b-instruct` | ✅ **Confirmed** | ✅ | Large context |
| `mistralai/mistral-large-3-675b-instruct-2512` | ✅ **Confirmed** | ✅ | Mistral flagship |
| `moonshotai/kimi-k2-thinking` | ✅ **Confirmed** | ✅ | Thinking + tool calling |

**Models with NO/poor tool calling** (confirmed in testing):
- `deepseek-ai/deepseek-v3.2` — ignores tools, responds with text instead
- `moonshotai/kimi-k2-instruct` — returns empty tool_calls array
- `qwen/qwq-32b` — reasoning model, no tool calling support

**Streaming Format (confirmed standard OpenAI SSE):**
```
data: {"choices":[{"delta":{"role":"assistant","content":""}}]}
data: {"choices":[{"delta":{"content":"Hello"}}]}
data: {"choices":[{"delta":{"content":" world"}}]}
data: {"choices":[{"delta":{"tool_calls":[{"index":0,"id":"...","type":"function","function":{"name":"bash","arguments":""}}]}}]}
data: {"choices":[{"delta":{"tool_calls":[{"index":0,"function":{"arguments":"{\"command\": \"ls\"}"}}]}}]}
data: {"choices":[{"finish_reason":"tool_calls"}]}
data: [DONE]
```

**Usage object format:**
```json
{
  "usage": {
    "prompt_tokens": 182,
    "completion_tokens": 22,
    "total_tokens": 204
  }
}
```

### 3.2 Full Available Model Catalog (230+ models)

Key models organized by capability tier on your account:

**Tier 1 — Ultra (Most Capable, Tool-Calling):**
- `nvidia/llama-3.1-nemotron-ultra-253b-v1` ← **Default Primary**
- `qwen/qwen3-coder-480b-a35b-instruct` ← **Default Code Specialist**
- `meta/llama-3.1-405b-instruct`
- `mistralai/mistral-large-3-675b-instruct-2512`
- `qwen/qwen3.5-397b-a17b`

**Tier 2 — Super (Fast, Tool-Calling):**
- `nvidia/llama-3.3-nemotron-super-49b-v1` ← **Default Fast**
- `nvidia/llama-3.3-nemotron-super-49b-v1.5`
- `meta/llama-3.3-70b-instruct`
- `mistralai/mistral-large-2-instruct`
- `qwen/qwen3.5-122b-a10b`

**Tier 3 — Reasoning (Thinking-capable):**
- `moonshotai/kimi-k2-thinking`
- `qwen/qwq-32b`
- `deepseek-ai/deepseek-r1-distill-qwen-32b`
- `microsoft/phi-4-mini-flash-reasoning`

**Tier 4 — Mini (Speed, simple tasks):**
- `meta/llama-3.2-3b-instruct`
- `meta/llama-3.1-8b-instruct`
- `nvidia/mistral-nemo-minitron-8b-base`
- `microsoft/phi-4-mini-instruct`
- `nvidia/llama-3.1-nemotron-nano-8b-v1`

**Vision-capable:**
- `meta/llama-3.2-11b-vision-instruct`
- `meta/llama-3.2-90b-vision-instruct`
- `microsoft/phi-4-multimodal-instruct`
- `nvidia/llama-3.1-nemotron-nano-vl-8b-v1`

---

## 4. Architecture Design

```
┌─────────────────────────────────────────────────────────────────────┐
│                        BROWSER (Client)                              │
│                                                                      │
│  ┌─────────────────────────────────────────────────────────────┐   │
│  │                    Next.js React App                         │   │
│  │                                                              │   │
│  │  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐  │   │
│  │  │ ChatPane │  │FilePanel │  │StatusBar │  │Settings  │  │   │
│  │  └──────────┘  └──────────┘  └──────────┘  └──────────┘  │   │
│  │       │                                                      │   │
│  │  ┌────▼──────────────────────────────────────────────────┐  │   │
│  │  │          useChat() ← SSE Stream Consumer               │  │   │
│  │  │   Zustand store (messages, tools, session, model)      │  │   │
│  │  └────────────────────────────────────────────────────────┘  │   │
│  └─────────────────────────────────────────────────────────────┘   │
│                              │  HTTP/SSE                             │
└──────────────────────────────┼──────────────────────────────────────┘
                               │
┌──────────────────────────────▼──────────────────────────────────────┐
│              SERVER (Node.js / Bun — API Server)                     │
│                                                                      │
│  ┌──────────────────────────────────────────────────────────────┐  │
│  │                   POST /api/chat  (SSE endpoint)              │  │
│  │                                                              │  │
│  │  ┌─────────────────────────────────────────────────────┐   │  │
│  │  │              ConversationEngine                       │   │  │
│  │  │  (ported from query.ts + QueryEngine.ts)             │   │  │
│  │  │                                                       │   │  │
│  │  │  loop:                                                │   │  │
│  │  │    1. Build messages array                            │   │  │
│  │  │    2. Call NIM API (streaming)                        │   │  │
│  │  │    3. Parse tool_calls from stream                    │   │  │
│  │  │    4. Execute tools (all 30+)                         │   │  │
│  │  │    5. Append tool results                             │   │  │
│  │  │    6. Loop until finish_reason=stop                   │   │  │
│  │  │    7. SSE-stream ALL events to browser               │   │  │
│  │  └─────────────────────────────────────────────────────┘   │  │
│  └──────────────────────────────────────────────────────────────┘  │
│                                                                      │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌──────────┐ │
│  │  NIM Client │  │ Tool Engine │  │  Sessions   │  │   MCP    │ │
│  │  (OpenAI    │  │ (30+ tools) │  │  (SQLite /  │  │  Client  │ │
│  │   SDK+NIM)  │  │             │  │   files)    │  │          │ │
│  └─────────────┘  └─────────────┘  └─────────────┘  └──────────┘ │
│                                                                      │
└─────────────────────────────┬───────────────────────────────────────┘
                              │  HTTPS
┌─────────────────────────────▼───────────────────────────────────────┐
│              NVIDIA NIM API  (integrate.api.nvidia.com/v1)           │
│                                                                      │
│   nvidia/llama-3.1-nemotron-ultra-253b-v1  (Primary)               │
│   nvidia/llama-3.3-nemotron-super-49b-v1   (Fast)                  │
│   qwen/qwen3-coder-480b-a35b-instruct       (Code)                  │
│   ...230+ models                                                     │
└──────────────────────────────────────────────────────────────────────┘
```

### 4.1 Data Flow for a Single User Turn

```
User types message → POST /api/chat
  → Server: build system prompt + message history
  → Server: append user message
  → Server: stream request to NIM API
    → NIM streams text chunks → SSE to browser (type: "text_delta")
    → NIM sends tool_calls → Server executes tool
      → Tool result → append to messages
      → SSE to browser (type: "tool_use" + "tool_result")
    → NIM sends finish_reason: "stop"
  → Server: save transcript
  → Server: SSE "done" event with usage stats
Browser: renders all events in real time
```

---

## 5. Technology Stack

| Layer | Technology | Why |
|-------|-----------|-----|
| **Frontend Framework** | Next.js 15 (App Router) | SSR, API routes, file-based routing |
| **UI Components** | shadcn/ui + Tailwind CSS | Beautiful, accessible, customizable |
| **State Management** | Zustand | Lightweight, immer-compatible, perfect for chat state |
| **Streaming** | Server-Sent Events (SSE) via `ReadableStream` | Native browser support, unidirectional, perfect for AI |
| **Code Highlighting** | Shiki | Same engine as VS Code, 200+ languages |
| **Markdown** | react-markdown + remark-gfm | GitHub-flavored markdown |
| **Diff View** | react-diff-viewer or monaco-editor diff | File edit visualization |
| **File Tree** | react-arborist or custom | File system navigation |
| **NIM API Client** | OpenAI SDK v4 (pointed at NIM) | Official OpenAI SDK is NIM-compatible |
| **Server Runtime** | Bun (preferred) or Node.js 20+ | Bun for performance, Node for compatibility |
| **Database** | SQLite via `better-sqlite3` | Lightweight, file-based, no server needed |
| **Schema/Validation** | Zod | Matches original codebase, type-safe |
| **Package Manager** | pnpm | Faster, disk-efficient monorepo |
| **Monorepo** | Turborepo | Parallel builds, caching |
| **TypeScript** | 5.5+ strict mode | Full type safety |
| **Testing** | Vitest + Testing Library | Fast, Vite-based |
| **Process Execution** | Node.js `child_process` / Bun | Bash tool execution |

---

## 6. Module-by-Module Conversion Map

### KEEP (Direct Port — Logic Unchanged)

| Original | New Location | Notes |
|----------|-------------|-------|
| `src/Tool.ts` | `packages/core/src/Tool.ts` | Remove Ink render methods, keep all logic |
| `src/QueryEngine.ts` | `packages/core/src/ConversationEngine.ts` | Core loop unchanged |
| `src/query.ts` | `packages/core/src/query.ts` | Heavy adaptation for NIM format |
| `src/tools.ts` | `packages/core/src/tools.ts` | Tool registry |
| `src/utils/permissions/*` | `packages/core/src/permissions/*` | Entire permission system kept |
| `src/utils/messages.ts` | `packages/core/src/messages.ts` | Message type logic |
| `src/utils/git.ts` | `packages/core/src/utils/git.ts` | Git integration |
| `src/utils/gitDiff.ts` | `packages/core/src/utils/gitDiff.ts` | Diff generation |
| `src/utils/ripgrep.ts` | `packages/core/src/utils/ripgrep.ts` | Grep tool backend |
| `src/utils/fileHistory.ts` | `packages/core/src/utils/fileHistory.ts` | File operations |
| `src/utils/cronScheduler.ts` | `packages/core/src/utils/cronScheduler.ts` | Cron tasks |
| `src/memdir/*` | `packages/core/src/memdir/*` | Memory/CLAUDE.md system |
| `src/utils/hooks/*` | `packages/core/src/hooks/*` | Lifecycle hooks |
| `src/coordinator/*` | `packages/core/src/coordinator/*` | Multi-agent coordination |
| `src/utils/swarm/*` | `packages/core/src/swarm/*` | Agent swarm |
| `src/commands.ts` | `packages/core/src/commands.ts` | Slash command definitions |
| `src/Task.ts` + `src/tasks.ts` | `packages/core/src/Task.ts` | Background task system |
| `src/utils/worktree.ts` | `packages/core/src/utils/worktree.ts` | Git worktrees |
| `src/utils/analyzeContext.ts` | `packages/core/src/utils/analyzeContext.ts` | Context analysis |
| `src/utils/systemPrompt.ts` | `packages/core/src/utils/systemPrompt.ts` | System prompt building |
| `src/constants/prompts.ts` | `packages/core/src/constants/prompts.ts` | Main system prompt |

### ADAPT (Port with Significant Changes)

| Original | New Location | Changes |
|----------|-------------|---------|
| `src/services/api/claude.ts` | `packages/nim-sdk/src/client.ts` | Replace Anthropic streaming with OpenAI SSE format |
| `src/utils/api.ts` | `packages/nim-sdk/src/api.ts` | toolToAPISchema → OpenAI function format; remove cache_control |
| `src/utils/auth.ts` | `packages/core/src/auth.ts` | NIM API key only; remove OAuth, keychain, Bedrock/Vertex |
| `src/utils/model/model.ts` | `packages/nim-sdk/src/models.ts` | NIM model IDs, capabilities, defaults |
| `src/utils/model/modelCost.ts` | `packages/nim-sdk/src/pricing.ts` | NIM token pricing (per model) |
| `src/utils/config.ts` | `packages/core/src/config.ts` | Remove Anthropic-specific fields; add NIM config |
| `src/cost-tracker.ts` | `packages/core/src/cost-tracker.ts` | Adapt usage field names to OpenAI format |
| `src/utils/messages/mappers.ts` | `packages/core/src/messages/mappers.ts` | Anthropic message format → OpenAI format |
| `src/utils/sessionStorage.ts` | `packages/core/src/session/storage.ts` | SQLite instead of JSONL |
| `src/setup.ts` | `packages/core/src/setup.ts` | Remove terminal-specific parts |
| All `src/tools/*/ToolName.ts` | `packages/core/src/tools/ToolName.ts` | Remove Ink UI render methods, keep logic |
| `src/bootstrap/state.ts` | `packages/core/src/state.ts` | Remove terminal-specific state |
| `src/utils/thinking.ts` | `packages/nim-sdk/src/thinking.ts` | Map to NIM reasoning models |
| `src/utils/tokens.ts` | `packages/nim-sdk/src/tokens.ts` | Recalibrate for NIM models |

### REPLACE (New Web Implementation)

| Original (CLI) | New (Web) | Notes |
|----------------|-----------|-------|
| `src/ink/*` (custom Ink fork) | React + shadcn/ui | Entire terminal renderer → web UI |
| `src/screens/REPL.tsx` | `apps/web/app/page.tsx` | Main chat interface |
| `src/components/*` (60+ Ink components) | `apps/web/components/*` | Web React components |
| `src/hooks/*` (CLI hooks) | `apps/web/hooks/*` | Web-specific React hooks |
| `src/entrypoints/cli.tsx` | `apps/web/app/api/chat/route.ts` | API entry point |
| `src/main.tsx` | `apps/server/src/server.ts` | Server bootstrap |
| `src/vim/*` | Optional Monaco editor | Full web editor available |
| `src/context/voice.tsx` | Web Speech API | Browser-native voice input |

### REMOVE (Not Applicable to Web)

| Original | Reason |
|----------|--------|
| `src/upstreamproxy/*` | Terminal proxy — not needed in web |
| `src/constants/oauth.ts` | Anthropic OAuth — using NIM key auth |
| All Anthropic SDK imports | Replaced with OpenAI SDK → NIM |
| `src/constants/betas.ts` | Anthropic-specific beta headers removed |
| `src/migrations/*` | CLI config migrations — fresh start |
| `src/utils/ansiToPng.ts` | Terminal ANSI export — not needed |
| `src/utils/appleTerminalBackup.ts` | Mac terminal backup |
| `src/utils/iTermBackup.ts` | iTerm2 backup |
| `src/utils/autoUpdater.ts` | CLI auto-updater |
| `src/utils/localInstaller.ts` | CLI installer |
| `src/keybindings/*` | Terminal keybindings — use web shortcuts |

---

## 7. Project Structure

```
nim-code-web/
│
├── apps/
│   ├── web/                              # Next.js 15 frontend
│   │   ├── app/
│   │   │   ├── layout.tsx               # Root layout with providers
│   │   │   ├── page.tsx                 # Main chat page
│   │   │   ├── sessions/
│   │   │   │   ├── page.tsx             # Session list
│   │   │   │   └── [id]/page.tsx        # Resume session
│   │   │   └── api/
│   │   │       ├── chat/route.ts        # Main SSE streaming endpoint
│   │   │       ├── tools/
│   │   │       │   └── [tool]/route.ts  # Tool execution endpoints
│   │   │       ├── sessions/
│   │   │       │   ├── route.ts         # List/create sessions
│   │   │       │   └── [id]/route.ts    # Get/delete session
│   │   │       ├── files/route.ts       # File browser API
│   │   │       └── models/route.ts      # Available models
│   │   ├── components/
│   │   │   ├── chat/
│   │   │   │   ├── ChatWindow.tsx       # Main chat container
│   │   │   │   ├── MessageList.tsx      # Virtualized message list
│   │   │   │   ├── MessageItem.tsx      # Individual message
│   │   │   │   ├── UserMessage.tsx      # User message bubble
│   │   │   │   ├── AssistantMessage.tsx # Assistant response
│   │   │   │   ├── ThinkingBlock.tsx    # Reasoning display
│   │   │   │   └── InputArea.tsx        # Chat input box
│   │   │   ├── tools/
│   │   │   │   ├── ToolCallDisplay.tsx  # Tool use pill
│   │   │   │   ├── BashOutput.tsx       # Terminal-style bash output
│   │   │   │   ├── FileDiff.tsx         # File edit diff view
│   │   │   │   ├── FileTree.tsx         # File browser sidebar
│   │   │   │   ├── WebFetchResult.tsx   # Web fetch display
│   │   │   │   ├── TodoList.tsx         # Todo tracker display
│   │   │   │   └── AgentProgress.tsx    # Sub-agent status
│   │   │   ├── layout/
│   │   │   │   ├── Sidebar.tsx          # Left sidebar (sessions, files)
│   │   │   │   ├── StatusBar.tsx        # Bottom: model/tokens/cost
│   │   │   │   ├── TopBar.tsx           # Header: title, settings
│   │   │   │   └── MainLayout.tsx       # Three-panel layout
│   │   │   ├── settings/
│   │   │   │   ├── ModelPicker.tsx      # NIM model selector
│   │   │   │   ├── PermissionsPanel.tsx # Tool permission manager
│   │   │   │   ├── McpServers.tsx       # MCP server config
│   │   │   │   └── GeneralSettings.tsx  # Config editor
│   │   │   ├── ui/                      # shadcn/ui components
│   │   │   │   ├── button.tsx
│   │   │   │   ├── card.tsx
│   │   │   │   ├── dialog.tsx
│   │   │   │   ├── dropdown-menu.tsx
│   │   │   │   ├── scroll-area.tsx
│   │   │   │   ├── badge.tsx
│   │   │   │   ├── tooltip.tsx
│   │   │   │   └── ...
│   │   │   └── markdown/
│   │   │       ├── Markdown.tsx         # Markdown renderer
│   │   │       ├── CodeBlock.tsx        # Shiki syntax highlighting
│   │   │       └── MarkdownTable.tsx    # Table rendering
│   │   ├── hooks/
│   │   │   ├── useChat.ts              # Main chat state + SSE consumer
│   │   │   ├── useSession.ts           # Session management
│   │   │   ├── useToolExecution.ts     # Tool call handling
│   │   │   ├── useFileTree.ts          # File system navigation
│   │   │   ├── useKeyboardShortcuts.ts # Web keyboard shortcuts
│   │   │   ├── useModelPicker.ts       # Model selection state
│   │   │   └── usePermissions.ts       # Permission state
│   │   ├── store/
│   │   │   ├── chatStore.ts            # Zustand: messages, session
│   │   │   ├── settingsStore.ts        # Zustand: config, model
│   │   │   └── uiStore.ts             # Zustand: panels, loading
│   │   ├── lib/
│   │   │   └── utils.ts               # cn(), formatters
│   │   └── styles/
│   │       └── globals.css            # Tailwind global styles
│   │
│   └── server/                         # Optional: separate server process
│       └── src/
│           └── index.ts               # If running as standalone API server
│
├── packages/
│   ├── core/                           # Ported Claude Code engine
│   │   ├── src/
│   │   │   ├── Tool.ts                # Tool interface (adapted)
│   │   │   ├── ConversationEngine.ts  # Ported QueryEngine.ts
│   │   │   ├── query.ts               # Ported query loop
│   │   │   ├── tools.ts               # Tool registry
│   │   │   ├── commands.ts            # Slash command definitions
│   │   │   ├── setup.ts               # Session setup
│   │   │   ├── Task.ts                # Background tasks
│   │   │   ├── cost-tracker.ts        # Token/cost tracking
│   │   │   ├── history.ts             # Conversation history
│   │   │   ├── session/
│   │   │   │   ├── storage.ts         # SQLite session persistence
│   │   │   │   └── resume.ts          # Session resume logic
│   │   │   ├── tools/
│   │   │   │   ├── BashTool.ts
│   │   │   │   ├── FileReadTool.ts
│   │   │   │   ├── FileEditTool.ts
│   │   │   │   ├── FileWriteTool.ts
│   │   │   │   ├── GlobTool.ts
│   │   │   │   ├── GrepTool.ts
│   │   │   │   ├── NotebookEditTool.ts
│   │   │   │   ├── WebFetchTool.ts
│   │   │   │   ├── WebSearchTool.ts
│   │   │   │   ├── AgentTool.ts
│   │   │   │   ├── AskUserQuestionTool.ts
│   │   │   │   ├── EnterPlanModeTool.ts
│   │   │   │   ├── ExitPlanModeTool.ts
│   │   │   │   ├── TodoWriteTool.ts
│   │   │   │   ├── SkillTool.ts
│   │   │   │   ├── ConfigTool.ts
│   │   │   │   ├── LSPTool.ts
│   │   │   │   ├── TaskTools.ts
│   │   │   │   ├── SendMessageTool.ts
│   │   │   │   ├── BriefTool.ts
│   │   │   │   ├── WorktreeTools.ts
│   │   │   │   ├── ToolSearchTool.ts
│   │   │   │   ├── MCPTool.ts
│   │   │   │   ├── McpResourceTools.ts
│   │   │   │   ├── SleepTool.ts
│   │   │   │   └── CronTools.ts
│   │   │   ├── permissions/
│   │   │   │   ├── permissions.ts
│   │   │   │   ├── permissionsLoader.ts
│   │   │   │   ├── yoloClassifier.ts
│   │   │   │   ├── bashClassifier.ts
│   │   │   │   ├── filesystem.ts
│   │   │   │   └── PermissionMode.ts
│   │   │   ├── messages/
│   │   │   │   ├── mappers.ts         # Message format conversion
│   │   │   │   └── systemInit.ts      # System prompt init
│   │   │   ├── memdir/
│   │   │   │   └── ...               # Memory system (direct port)
│   │   │   ├── hooks/
│   │   │   │   └── ...               # Lifecycle hooks (direct port)
│   │   │   ├── swarm/
│   │   │   │   └── ...               # Multi-agent (direct port)
│   │   │   ├── coordinator/
│   │   │   │   └── ...               # Agent coordinator (direct port)
│   │   │   ├── utils/
│   │   │   │   ├── git.ts
│   │   │   │   ├── gitDiff.ts
│   │   │   │   ├── ripgrep.ts
│   │   │   │   ├── worktree.ts
│   │   │   │   ├── fileHistory.ts
│   │   │   │   ├── systemPrompt.ts
│   │   │   │   └── ...
│   │   │   ├── constants/
│   │   │   │   ├── prompts.ts         # Main system prompt (kept)
│   │   │   │   ├── tools.ts           # Tool constants
│   │   │   │   └── system.ts          # OS constants
│   │   │   ├── config.ts              # App config (adapted)
│   │   │   ├── auth.ts                # NIM API key auth
│   │   │   └── types.ts               # Shared types
│   │   └── package.json
│   │
│   ├── nim-sdk/                        # NVIDIA NIM API wrapper
│   │   ├── src/
│   │   │   ├── client.ts              # NIM client (OpenAI SDK → NIM)
│   │   │   ├── streaming.ts           # SSE stream parser
│   │   │   ├── models.ts              # NIM model catalog + caps
│   │   │   ├── pricing.ts             # NIM token pricing
│   │   │   ├── api.ts                 # toolToNIMSchema(), buildRequest()
│   │   │   ├── types.ts               # NIM-specific types
│   │   │   └── thinking.ts            # Reasoning model support
│   │   └── package.json
│   │
│   └── shared/                        # Types shared browser↔server
│       ├── src/
│       │   ├── sse-events.ts          # SSE event type definitions
│       │   ├── api-types.ts           # Request/response types
│       │   └── tool-types.ts          # Tool input/output types
│       └── package.json
│
├── turbo.json                          # Turborepo config
├── package.json                        # Root workspace
├── pnpm-workspace.yaml
└── .env                               # NVIDIA_API_KEY=...
```

---

## 8. Phase-by-Phase Build Plan

### Phase 1 — Foundation (Week 1)
**Goal:** Working NIM API client + basic streaming chat

Tasks:
1. Initialize monorepo (pnpm + Turborepo)
2. Create `packages/nim-sdk` with NIM client
3. Implement streaming SSE parser for OpenAI format
4. Implement tool schema converter (`toolToNIMSchema()`)
5. Create message format mappers (internal → OpenAI format)
6. Create Next.js `apps/web` project
7. Implement `/api/chat` SSE endpoint
8. Build minimal chat UI (input + message list)
9. Test end-to-end: type message → NIM streams → display reply

**Deliverable:** Basic chat that streams responses from NIM

---

### Phase 2 — Core Tool Engine (Week 2)
**Goal:** Full tool execution loop working

Tasks:
1. Port `Tool.ts` interface to web-compatible version
2. Port `query.ts` conversation loop (without Ink dependencies)
3. Port `QueryEngine.ts` to `ConversationEngine.ts`
4. Implement BashTool (server-side execution)
5. Implement FileReadTool, FileWriteTool, FileEditTool
6. Implement GlobTool, GrepTool
7. Wire tool execution into `/api/chat` loop
8. Add tool call + tool result display in UI
9. Test: ask agent to "read package.json and list its dependencies"

**Deliverable:** Full agentic loop with file tools

---

### Phase 3 — Permission System (Week 2-3)
**Goal:** All permission modes working

Tasks:
1. Port `src/utils/permissions/permissions.ts`
2. Port `src/utils/permissions/yoloClassifier.ts`
3. Port `src/utils/permissions/bashClassifier.ts`
4. Port `src/utils/permissions/filesystem.ts`
5. Build permission request UI (ask user to allow/deny tool)
6. Implement auto-approve (bypass) mode
7. Persist permission rules in config
8. Test: bash command requires user approval in ask mode

**Deliverable:** Ask/auto/bypass permission modes

---

### Phase 4 — Session System (Week 3)
**Goal:** Session persistence + resume

Tasks:
1. Set up SQLite database schema
2. Port session storage (JSONL → SQLite)
3. Implement session CREATE, LIST, GET, DELETE APIs
4. Implement session resume (load messages from DB)
5. Build session list UI (sidebar)
6. Auto-save every assistant message
7. Test: close browser, reopen → conversation still there

**Deliverable:** Persistent sessions with resume

---

### Phase 5 — Remaining Tools (Week 3-4)
**Goal:** All 30+ tools implemented

Tasks:
1. WebFetchTool (URL → markdown)
2. WebSearchTool
3. NotebookEditTool
4. AgentTool (sub-agent spawning)
5. AskUserQuestionTool (UI component)
6. EnterPlanModeTool / ExitPlanModeTool
7. TodoWriteTool (with live todo display)
8. ConfigTool
9. LSPTool
10. TaskCreateTool / TaskGetTool / etc.
11. SendMessageTool (inter-agent)
12. BriefTool
13. EnterWorktreeTool / ExitWorktreeTool
14. ToolSearchTool
15. SleepTool
16. CronCreateTool / CronDeleteTool / CronListTool
17. MCPTool + MCP client

**Deliverable:** Feature-complete tool suite

---

### Phase 6 — Advanced Features (Week 4-5)
**Goal:** Auto-compact, hooks, multi-agent, slash commands

Tasks:
1. Auto-compact: detect context overflow → summarize → continue
2. Port hooks system (PreToolUse, PostToolUse, etc.)
3. Port multi-agent swarm
4. Port coordinator mode
5. Implement slash commands as chat commands
6. Port memory system (CLAUDE.md)
7. Port skill system
8. Port MCP server support

**Deliverable:** Full Claude Code equivalent feature set

---

### Phase 7 — UI Polish (Week 5)
**Goal:** World-class web UI

Tasks:
1. Model picker with all NIM models
2. Token/cost status bar
3. Settings panel (permissions, model, MCP, hooks)
4. File browser sidebar
5. Syntax-highlighted code blocks with copy button
6. File edit diff view (side-by-side)
7. Dark/light theme support
8. Mobile-responsive layout
9. Keyboard shortcuts
10. Session search
11. Export conversation

**Deliverable:** Production-quality web UI

---

### Phase 8 — Testing & Production (Week 6)
**Goal:** Stable, deployable product

Tasks:
1. Unit tests for NIM SDK
2. Integration tests for conversation loop
3. Tool unit tests
4. E2E tests for core flows
5. Performance testing (virtual scroll, large files)
6. Security review (path traversal, command injection)
7. Docker containerization
8. Environment variable docs
9. Deployment guide (Vercel / self-hosted)

---

## 9. NIM Model Tier System

```typescript
// packages/nim-sdk/src/models.ts

export const NIM_MODELS = {
  // Tier 1: Ultra — Most capable, best for complex agentic tasks
  'nemotron-ultra': {
    id: 'nvidia/llama-3.1-nemotron-ultra-253b-v1',
    displayName: 'Nemotron Ultra 253B',
    tier: 'ultra',
    contextWindow: 128_000,
    maxOutputTokens: 4_096,
    supportsToolCalling: true,
    supportsVision: false,
    supportsThinking: false,
    costPer1MInput: 0.35,   // NIM pricing (check NVIDIA docs)
    costPer1MOutput: 1.40,
  },
  
  // Tier 1: Code specialist — Best for code generation/editing
  'qwen3-coder': {
    id: 'qwen/qwen3-coder-480b-a35b-instruct',
    displayName: 'Qwen3 Coder 480B',
    tier: 'ultra',
    contextWindow: 131_072,
    maxOutputTokens: 8_192,
    supportsToolCalling: true,
    supportsVision: false,
    supportsThinking: false,
    costPer1MInput: 0.60,
    costPer1MOutput: 2.40,
  },
  
  // Tier 2: Super — Fast, balanced
  'nemotron-super': {
    id: 'nvidia/llama-3.3-nemotron-super-49b-v1',
    displayName: 'Nemotron Super 49B',
    tier: 'super',
    contextWindow: 128_000,
    maxOutputTokens: 4_096,
    supportsToolCalling: true,
    supportsVision: false,
    supportsThinking: false,
    costPer1MInput: 0.20,
    costPer1MOutput: 0.80,
  },
  
  // Tier 2: Large open model
  'llama-405b': {
    id: 'meta/llama-3.1-405b-instruct',
    displayName: 'Llama 3.1 405B',
    tier: 'super',
    contextWindow: 131_072,
    maxOutputTokens: 4_096,
    supportsToolCalling: true,
    supportsVision: false,
    supportsThinking: false,
    costPer1MInput: 0.20,
    costPer1MOutput: 0.80,
  },
  
  // Tier 3: Reasoning
  'qwq-32b': {
    id: 'qwen/qwq-32b',
    displayName: 'QwQ 32B (Reasoning)',
    tier: 'reasoning',
    contextWindow: 32_768,
    maxOutputTokens: 8_192,
    supportsToolCalling: false,  // reasoning models typically no tool calling
    supportsVision: false,
    supportsThinking: true,      // chain-of-thought output
    costPer1MInput: 0.15,
    costPer1MOutput: 0.60,
  },
  
  // Tier 4: Mini — Fastest, for simple tasks
  'llama-70b': {
    id: 'meta/llama-3.3-70b-instruct',
    displayName: 'Llama 3.3 70B',
    tier: 'mini',
    contextWindow: 131_072,
    maxOutputTokens: 4_096,
    supportsToolCalling: true,
    supportsVision: false,
    supportsThinking: false,
    costPer1MInput: 0.04,
    costPer1MOutput: 0.16,
  },
  
  // Vision
  'llama-vision-90b': {
    id: 'meta/llama-3.2-90b-vision-instruct',
    displayName: 'Llama 3.2 Vision 90B',
    tier: 'super',
    contextWindow: 131_072,
    maxOutputTokens: 4_096,
    supportsToolCalling: false,
    supportsVision: true,
    supportsThinking: false,
    costPer1MInput: 0.50,
    costPer1MOutput: 2.00,
  },
} as const;

// Defaults
export const DEFAULT_MODEL = 'nemotron-ultra';         // Most capable
export const DEFAULT_FAST_MODEL = 'nemotron-super';    // Fast responses  
export const DEFAULT_CODE_MODEL = 'qwen3-coder';       // Code tasks
export const DEFAULT_AGENT_MODEL = 'nemotron-super';   // Sub-agents (speed)
```

---

## 10. API Layer Design

### 10.1 NIM Client (`packages/nim-sdk/src/client.ts`)

```typescript
import OpenAI from 'openai';

export function createNIMClient(apiKey: string): OpenAI {
  return new OpenAI({
    apiKey,
    baseURL: 'https://integrate.api.nvidia.com/v1',
    defaultHeaders: {
      'User-Agent': 'nim-code-web/1.0',
    },
    maxRetries: 3,
    timeout: 600_000, // 10 minute timeout for long tool loops
  });
}

// Singleton per API key
let _client: OpenAI | null = null;
export function getNIMClient(): OpenAI {
  if (!_client) {
    const key = process.env.NVIDIA_API_KEY;
    if (!key) throw new Error('NVIDIA_API_KEY environment variable not set');
    _client = createNIMClient(key);
  }
  return _client;
}
```

### 10.2 Tool Schema Conversion (`packages/nim-sdk/src/api.ts`)

```typescript
import { zodToJsonSchema } from 'zod-to-json-schema';
import type { Tool } from '@nim-code/core';
import type { ChatCompletionTool } from 'openai/resources';

export function toolToNIMSchema(tool: Tool): ChatCompletionTool {
  const jsonSchema = tool.inputJSONSchema ?? zodToJsonSchema(tool.inputSchema, {
    name: tool.name,
    $refStrategy: 'none',
  });
  
  return {
    type: 'function',
    function: {
      name: tool.name,
      description: tool.description ?? '',
      parameters: jsonSchema as Record<string, unknown>,
      strict: false, // NIM doesn't support strict mode
    },
  };
}

export function toolsToNIMSchemas(tools: Tool[]): ChatCompletionTool[] {
  return tools.map(toolToNIMSchema);
}
```

### 10.3 Message Format Conversion (`packages/nim-sdk/src/api.ts`)

```typescript
import type { ChatCompletionMessageParam } from 'openai/resources';
import type { Message } from '@nim-code/core';

export function messagesToOpenAI(messages: Message[]): ChatCompletionMessageParam[] {
  const result: ChatCompletionMessageParam[] = [];
  
  for (const msg of messages) {
    if (msg.type === 'user') {
      result.push({
        role: 'user',
        content: typeof msg.content === 'string' 
          ? msg.content 
          : contentBlocksToString(msg.content),
      });
    } else if (msg.type === 'assistant') {
      const assistantMsg: ChatCompletionMessageParam = {
        role: 'assistant',
        content: msg.textContent ?? null,
      };
      if (msg.toolCalls?.length) {
        assistantMsg.tool_calls = msg.toolCalls.map(tc => ({
          id: tc.id,
          type: 'function',
          function: {
            name: tc.name,
            arguments: JSON.stringify(tc.input),
          },
        }));
      }
      result.push(assistantMsg);
    } else if (msg.type === 'tool_result') {
      result.push({
        role: 'tool',
        tool_call_id: msg.toolCallId,
        content: typeof msg.content === 'string'
          ? msg.content
          : JSON.stringify(msg.content),
      });
    }
  }
  
  return result;
}
```

### 10.4 Streaming Parser (`packages/nim-sdk/src/streaming.ts`)

```typescript
import type OpenAI from 'openai';

export interface StreamedToolCall {
  id: string;
  name: string;
  arguments: string; // JSON string being accumulated
}

export interface StreamEvent {
  type: 'text_delta' | 'tool_call_start' | 'tool_call_delta' | 'tool_call_done' | 'done';
  content?: string;
  toolCall?: StreamedToolCall;
  usage?: { promptTokens: number; completionTokens: number; totalTokens: number };
}

export async function* parseNIMStream(
  stream: AsyncIterable<OpenAI.Chat.Completions.ChatCompletionChunk>
): AsyncGenerator<StreamEvent> {
  const pendingArgs: Record<string, string> = {}; // index -> accumulated args
  const toolCallMeta: Record<string, { id: string; name: string }> = {};
  
  for await (const chunk of stream) {
    const delta = chunk.choices[0]?.delta;
    if (!delta) continue;
    
    // Text content
    if (delta.content) {
      yield { type: 'text_delta', content: delta.content };
    }
    
    // Tool calls (streamed in pieces)
    if (delta.tool_calls) {
      for (const tc of delta.tool_calls) {
        const idx = String(tc.index ?? 0);
        
        if (tc.id && tc.function?.name) {
          // First chunk: has id + name
          toolCallMeta[idx] = { id: tc.id, name: tc.function.name };
          pendingArgs[idx] = tc.function.arguments ?? '';
          yield {
            type: 'tool_call_start',
            toolCall: { id: tc.id, name: tc.function.name, arguments: '' },
          };
        } else if (tc.function?.arguments) {
          // Subsequent chunks: just argument fragments
          pendingArgs[idx] = (pendingArgs[idx] ?? '') + tc.function.arguments;
          yield {
            type: 'tool_call_delta',
            toolCall: {
              id: toolCallMeta[idx]?.id ?? idx,
              name: toolCallMeta[idx]?.name ?? '',
              arguments: tc.function.arguments,
            },
          };
        }
      }
    }
    
    // Finish
    const finishReason = chunk.choices[0]?.finish_reason;
    if (finishReason === 'tool_calls') {
      // Emit completed tool calls
      for (const [idx, meta] of Object.entries(toolCallMeta)) {
        yield {
          type: 'tool_call_done',
          toolCall: {
            id: meta.id,
            name: meta.name,
            arguments: pendingArgs[idx] ?? '{}',
          },
        };
      }
    }
    
    // Usage
    if (chunk.usage) {
      yield {
        type: 'done',
        usage: {
          promptTokens: chunk.usage.prompt_tokens,
          completionTokens: chunk.usage.completion_tokens,
          totalTokens: chunk.usage.total_tokens,
        },
      };
    }
  }
}
```

### 10.5 Main Chat SSE Endpoint (`apps/web/app/api/chat/route.ts`)

```typescript
import { NextRequest } from 'next/server';
import { ConversationEngine } from '@nim-code/core';
import { getNIMClient } from '@nim-code/nim-sdk';

export async function POST(req: NextRequest) {
  const { sessionId, message, model, workingDir } = await req.json();
  
  const engine = await ConversationEngine.load(sessionId, {
    model,
    workingDir,
    nimClient: getNIMClient(),
  });
  
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const sendEvent = (type: string, data: unknown) => {
        const payload = `data: ${JSON.stringify({ type, ...data })}\n\n`;
        controller.enqueue(encoder.encode(payload));
      };
      
      try {
        for await (const event of engine.submitMessage(message)) {
          sendEvent(event.type, event);
        }
        sendEvent('done', { sessionId: engine.sessionId });
      } catch (err) {
        sendEvent('error', { message: String(err) });
      } finally {
        controller.close();
      }
    },
  });
  
  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
    },
  });
}
```

---

## 11. Tool System Design

### 11.1 Web-Compatible Tool Interface

The original `Tool.ts` interface is kept but with Ink-specific methods removed:

```typescript
// packages/core/src/Tool.ts (adapted)

export interface Tool<Input = unknown, Output = unknown> {
  // Identity
  name: string;
  
  // Schema (one of these required)
  inputSchema: ZodSchema<Input>;
  inputJSONSchema?: JSONSchema;
  
  // Core execution
  call(
    input: Input, 
    context: ToolUseContext,
    canUseTool: (tool: Tool, input: unknown) => Promise<ToolPermissionResult>
  ): Promise<ToolResult<Output>>;
  
  // Prompt contribution
  prompt(options: ToolPromptOptions): Promise<string>;
  description(input: Input, options: DescriptionOptions): Promise<string>;
  
  // Permissions
  checkPermissions(input: Input, context: ToolUseContext): Promise<PermissionResult>;
  isReadOnly(input: Input): boolean;
  isDestructive(input: Input): boolean;
  isConcurrencySafe(input: Input): boolean;
  
  // Validation
  validateInput?(input: Input, context: ToolUseContext): Promise<ValidationResult>;
  
  // Result formatting (for message history)
  formatResult(output: Output): string;
  
  // Configuration
  maxResultSizeChars: number;
  isEnabled(context: ToolUseContext): boolean;
  
  // WEB-SPECIFIC: metadata for UI
  icon?: string;          // emoji or icon name for tool pill display
  category?: ToolCategory; // 'filesystem' | 'shell' | 'web' | 'agent' | 'other'
  uiComponent?: string;   // name of React component for custom display
}

// NEW: Web sends tool results back to browser via SSE
export type ToolSSEEvent = 
  | { type: 'tool_use'; toolCallId: string; toolName: string; input: unknown }
  | { type: 'tool_result'; toolCallId: string; toolName: string; output: unknown; isError: boolean }
  | { type: 'tool_progress'; toolCallId: string; toolName: string; message: string };
```

### 11.2 Tool Execution Context (Web-adapted)

```typescript
export interface ToolUseContext {
  // Same as original
  workingDir: string;
  tools: Tool[];
  sessionId: string;
  abortController: AbortController;
  messages: Message[];
  
  // Web-adapted
  sendSSEEvent: (event: ToolSSEEvent) => void;  // replaces Ink render methods
  
  // NEW: browser-side permission request via SSE
  requestPermission: (request: PermissionRequest) => Promise<PermissionDecision>;
  
  // File state cache
  readFileState: FileStateCache;
  
  // Agent context
  agentId?: string;
  parentEngine?: ConversationEngine;
}
```

### 11.3 BashTool Server-Side Execution

```typescript
// packages/core/src/tools/BashTool.ts

import { exec } from 'node:child_process';
import { promisify } from 'node:util';

const execAsync = promisify(exec);

export const BashTool: Tool<BashInput, BashOutput> = {
  name: 'Bash',
  icon: '💻',
  category: 'shell',
  
  inputSchema: z.object({
    command: z.string().describe('The bash command to execute'),
    timeout: z.number().optional().describe('Timeout in ms (default: 120000)'),
    description: z.string().optional(),
  }),
  
  async call(input, context) {
    // Security checks (ported from original)
    const permResult = await this.checkPermissions(input, context);
    if (!permResult.allowed) {
      return { type: 'error', error: `Permission denied: ${permResult.reason}` };
    }
    
    // Emit progress event
    context.sendSSEEvent({
      type: 'tool_use',
      toolCallId: context.currentToolCallId,
      toolName: 'Bash',
      input: { command: input.command },
    });
    
    try {
      const { stdout, stderr } = await execAsync(input.command, {
        cwd: context.workingDir,
        timeout: input.timeout ?? 120_000,
        maxBuffer: 10 * 1024 * 1024, // 10MB
        shell: '/bin/bash',
      });
      
      const output = [stdout, stderr].filter(Boolean).join('\n');
      const truncated = output.length > MAX_OUTPUT_CHARS 
        ? output.slice(0, MAX_OUTPUT_CHARS) + '...[truncated]' 
        : output;
      
      return { type: 'success', output: truncated };
    } catch (err: any) {
      return { type: 'error', error: err.message, stdout: err.stdout, stderr: err.stderr };
    }
  },
  
  // Security (ported from original 160KB of logic)
  async checkPermissions(input, context) {
    return checkBashPermissions(input.command, context);
  },
  
  isReadOnly: () => false,
  isDestructive: (input) => isDestructiveBashCommand(input.command),
  isConcurrencySafe: () => false,
};
```

---

## 12. Conversation Engine Design

### 12.1 ConversationEngine (`packages/core/src/ConversationEngine.ts`)

Ported from `QueryEngine.ts` with NIM adaptations:

```typescript
export class ConversationEngine {
  private messages: Message[] = [];
  private totalUsage: TokenUsage = { promptTokens: 0, completionTokens: 0, total: 0 };
  private readFileState: FileStateCache;
  
  constructor(private config: EngineConfig) {
    this.readFileState = new FileStateCache();
  }
  
  // Load existing session
  static async load(sessionId: string, config: EngineConfig): Promise<ConversationEngine> {
    const engine = new ConversationEngine(config);
    if (sessionId) {
      const stored = await SessionStorage.load(sessionId);
      if (stored) engine.messages = stored.messages;
    }
    return engine;
  }
  
  // Main entry point — yields SSE events as async generator
  async *submitMessage(userInput: string): AsyncGenerator<AppSSEEvent> {
    // Add user message
    this.messages.push({ type: 'user', content: userInput });
    
    // Yield user message confirmation
    yield { type: 'user_message', content: userInput };
    
    // Run the conversation loop
    yield* this.runLoop();
    
    // Persist session
    await SessionStorage.save(this.sessionId, this.messages, this.totalUsage);
  }
  
  private async *runLoop(): AsyncGenerator<AppSSEEvent> {
    let turnCount = 0;
    const MAX_TURNS = 100;
    
    while (turnCount < MAX_TURNS) {
      turnCount++;
      
      // Check if we need to compact
      if (this.shouldCompact()) {
        yield* this.compact();
      }
      
      // Build messages array for NIM
      const systemPrompt = await buildSystemPrompt(this.config);
      const nimMessages = messagesToOpenAI(this.messages);
      const nimTools = toolsToNIMSchemas(this.getEnabledTools());
      
      // Call NIM API
      const nimClient = this.config.nimClient;
      const stream = await nimClient.chat.completions.create({
        model: this.config.model ?? DEFAULT_MODEL,
        messages: [
          { role: 'system', content: systemPrompt },
          ...nimMessages,
        ],
        tools: nimTools,
        tool_choice: 'auto',
        stream: true,
        max_tokens: this.getMaxTokens(),
      });
      
      // Parse streaming response
      let assistantText = '';
      const pendingToolCalls: CompletedToolCall[] = [];
      
      for await (const event of parseNIMStream(stream)) {
        if (event.type === 'text_delta') {
          assistantText += event.content;
          yield { type: 'text_delta', content: event.content! };
        } else if (event.type === 'tool_call_done') {
          pendingToolCalls.push({
            id: event.toolCall!.id,
            name: event.toolCall!.name,
            input: JSON.parse(event.toolCall!.arguments),
          });
          yield {
            type: 'tool_call_start',
            toolCallId: event.toolCall!.id,
            toolName: event.toolCall!.name,
            input: JSON.parse(event.toolCall!.arguments),
          };
        } else if (event.type === 'done' && event.usage) {
          this.accumulateUsage(event.usage);
          yield { type: 'usage', usage: event.usage };
        }
      }
      
      // Add assistant message to history
      this.messages.push({
        type: 'assistant',
        content: assistantText,
        toolCalls: pendingToolCalls,
      });
      
      // If no tool calls, we're done
      if (pendingToolCalls.length === 0) break;
      
      // Execute all tool calls
      const toolResults = await this.executeToolCalls(pendingToolCalls);
      
      for (const result of toolResults) {
        yield {
          type: 'tool_result',
          toolCallId: result.toolCallId,
          toolName: result.toolName,
          output: result.output,
          isError: result.isError,
        };
        
        // Add tool result to history
        this.messages.push({
          type: 'tool_result',
          toolCallId: result.toolCallId,
          content: result.output,
          isError: result.isError,
        });
      }
      
      // Continue loop — model will respond to tool results
    }
  }
}
```

---

## 13. Web UI Design

### 13.1 Main Chat Interface

```
┌─────────────────────────────────────────────────────────────────┐
│  NIM Code  [session title]          [Model: Nemotron Ultra ▾]  │  ← TopBar
│  [≡ Sessions]  [📁 Files]  [⚙️ Settings]         [New Session] │
├────────────┬─────────────────────────────────┬──────────────────┤
│            │                                  │                  │
│  Sessions  │       Message List               │   File Browser   │
│  ────────  │  ─────────────────────────────  │  ──────────────  │
│  > Today   │  👤 User  (09:32)               │  📁 /project     │
│    Session │  Read the main.tsx file          │  ├── src/        │
│    · · ·   │                                  │  │   ├── app.ts  │
│            │  🤖 Assistant  (09:32)           │  │   └── ...     │
│  Yesterday │  I'll read the file for you.     │  ├── package.json│
│    · · ·   │  ┌─────────────────────────┐    │  └── README.md  │
│            │  │ 📖 Read  src/main.ts     │    │                  │
│            │  │ ✅ 2,847 lines            │    │                  │
│            │  └─────────────────────────┘    │                  │
│            │                                  │                  │
│            │  The file contains...            │                  │
│            │                                  │                  │
│            │  ┌─────────────────────────┐    │                  │
│            │  │ ```typescript            │    │                  │
│            │  │ import { foo } from...   │    │                  │
│            │  │ ```                      │    │                  │
│            │  └─────────────────────────┘    │                  │
│            │                                  │                  │
│            ├──────────────────────────────────┤                  │
│            │  [📎] Type a message...  [⏎ Send]│                  │  ← InputArea
├────────────┴─────────────────────────────────┴──────────────────┤
│  Model: Nemotron Ultra  │  🪙 1,247 tokens  │  💰 $0.0004       │  ← StatusBar
└─────────────────────────────────────────────────────────────────┘
```

### 13.2 Tool Call Display Components

Each tool gets a compact pill display when executing, expandable for details:

```
┌─ Tool Call ──────────────────────────────────────────────────────┐
│ 💻 Bash  [Running...]                                       [▼] │
│ $ ls -la src/components/ | head -20                              │
├──────────────────────────────────────────────────────────────────┤
│ total 128                                                        │
│ drwxr-xr-x  15 user  staff   480 Apr 11 09:32 .                 │
│ drwxr-xr-x  28 user  staff   896 Apr 11 09:31 ..                │
│ -rw-r--r--   1 user  staff  5821 Apr 10 22:15 ChatWindow.tsx    │
│ ...                                                              │
└──────────────────────────────────────────────────────────────────┘

┌─ Tool Call ──────────────────────────────────────────────────────┐
│ ✏️ Edit  src/components/ChatWindow.tsx                      [▼] │
├──────────────────────────────────────────────────────────────────┤
│ - const OLD_VALUE = 'foo'                                        │
│ + const NEW_VALUE = 'bar'                                        │
└──────────────────────────────────────────────────────────────────┘
```

### 13.3 Permission Request UI

```
┌─────────────────────────────────────────────────────┐
│  ⚠️  Permission Required                             │
│                                                      │
│  BashTool wants to run:                              │
│  ┌─────────────────────────────────────────────┐   │
│  │ $ rm -rf node_modules && npm install        │   │
│  └─────────────────────────────────────────────┘   │
│                                                      │
│  Risk: Medium — deletes node_modules directory       │
│                                                      │
│  [✅ Allow Once]  [🔓 Allow Always]  [❌ Deny]       │
└─────────────────────────────────────────────────────┘
```

---

## 14. Session & Persistence Design

### 14.1 SQLite Schema

```sql
-- Sessions table
CREATE TABLE sessions (
  id TEXT PRIMARY KEY,           -- UUID
  title TEXT,                    -- Auto-generated from first message
  working_dir TEXT,              -- Project working directory
  model TEXT,                    -- Model used
  created_at INTEGER,            -- Unix timestamp
  updated_at INTEGER,
  total_prompt_tokens INTEGER DEFAULT 0,
  total_completion_tokens INTEGER DEFAULT 0,
  total_cost_usd REAL DEFAULT 0
);

-- Messages table  
CREATE TABLE messages (
  id TEXT PRIMARY KEY,
  session_id TEXT REFERENCES sessions(id) ON DELETE CASCADE,
  sequence INTEGER,              -- Order within session
  type TEXT,                     -- 'user' | 'assistant' | 'tool_result' | 'system'
  content TEXT,                  -- JSON: message content
  tool_calls TEXT,               -- JSON: array of tool calls (for assistant msgs)
  tool_call_id TEXT,             -- For tool_result messages
  model TEXT,                    -- Model that generated this (assistant only)
  prompt_tokens INTEGER,
  completion_tokens INTEGER,
  created_at INTEGER
);

-- Compact boundaries
CREATE TABLE compactions (
  id TEXT PRIMARY KEY,
  session_id TEXT REFERENCES sessions(id),
  message_sequence INTEGER,      -- Which message was replaced by summary
  summary TEXT,                  -- The generated summary
  created_at INTEGER
);

-- Permissions
CREATE TABLE permissions (
  id TEXT PRIMARY KEY,
  tool_name TEXT,
  pattern TEXT,                  -- Command/path pattern
  decision TEXT,                 -- 'allow' | 'deny'
  scope TEXT,                    -- 'session' | 'project' | 'global'
  session_id TEXT,
  project_dir TEXT,
  created_at INTEGER
);

-- Config
CREATE TABLE config (
  key TEXT PRIMARY KEY,
  value TEXT                     -- JSON
);
```

---

## 15. Permission System Design

### 15.1 Permission Flow

```
Tool.call() requested
    │
    ▼
PermissionEngine.canUseTool(tool, input, context)
    │
    ├── Check: bypass mode? → allow immediately
    │
    ├── Check: tool.isReadOnly() && read-only allowed? → allow
    │
    ├── Check: existing permanent allow rule? → allow
    │
    ├── Check: existing permanent deny rule? → deny
    │
    ├── Check: yoloClassifier (auto-approve safe operations)?
    │       ├── BashClassifier: is command safe to auto-approve?
    │       └── FilesystemClassifier: is path within allowed dirs?
    │
    └── Send permission request to browser via SSE → wait for user decision
            │
            ├── User clicks "Allow Once" → allow this time only
            ├── User clicks "Allow Always" → save permanent allow rule
            └── User clicks "Deny" → deny + save optional deny rule
```

### 15.2 Permission Modes

- **`ask`** — Ask for every sensitive operation (default)
- **`auto`** — Auto-approve safe operations, ask for risky ones
- **`bypass`** — Allow everything (developer mode)

---

## 16. Features Included vs Adapted vs Dropped

### ✅ Fully Included (All Features)

| Feature | Notes |
|---------|-------|
| Multi-turn streaming chat | Full tool loop |
| All 30+ tools | Server-side execution |
| Permission system | With web UI for approval dialogs |
| Session persistence + resume | SQLite instead of JSONL |
| Auto-compact | Context overflow → summarize |
| Multi-agent / swarm | Server-side in-process agents |
| MCP support | Server-side MCP client |
| Hooks system | PreToolUse, PostToolUse, etc. |
| Memory system (CLAUDE.md) | File-based memory |
| Slash commands | Adapted as chat commands + UI buttons |
| Cost + token tracking | Per session dashboard |
| Plan mode | EnterPlanMode / ExitPlanMode tools |
| Todo tracking | TodoWrite tool with live sidebar |
| Git integration | Worktree, diff, git ops |
| Skill system | Reusable prompt workflows |
| Config management | Settings panel |
| Web fetch + search | Server-side |
| Notebook editing | Jupyter support |
| Agent Tool | Sub-agent spawning |
| Background tasks | TaskCreate/Get/Update/List/Stop |
| Cron scheduling | CronCreate/Delete/List |
| LSP integration | Language server |
| File browser sidebar | NEW (CLI didn't have visual file tree) |
| Conversation export | Export as MD/JSON |

### ⚙️ Adapted (Changed Implementation)

| Feature | CLI Version | Web Version |
|---------|-------------|-------------|
| Thinking/Reasoning | Anthropic interleaved thinking | Use `qwq-32b` / reasoning models |
| Prompt caching | Anthropic cache_control | Not available (NIM doesn't support) |
| Auth | Anthropic OAuth + API key | NVIDIA_API_KEY env var only |
| Vim mode | Full vim emulator in terminal | Monaco editor (built-in vim via extension) |
| Voice input | Terminal mic integration | Web Speech API (browser-native) |
| Terminal display | Custom Ink ANSI renderer | React components |
| Context window | Anthropic-specific windows | NIM model-specific windows |
| Model selection | claude-* models | NIM model catalog (230+ models) |
| Streaming | Anthropic beta SSE | Standard OpenAI SSE format |

### ❌ Dropped (Not Applicable)

| Feature | Reason |
|---------|--------|
| Anthropic OAuth | Using NIM API key auth |
| Claude.ai subscriber tiers | NIM has its own pricing |
| Bedrock / Vertex / Foundry | NIM replaces all providers |
| Anthropic beta headers | NIM uses standard OpenAI format |
| Terminal ANSI colors | Web CSS handles styling |
| Shell installer (`claude` binary) | Web app, no binary needed |
| macOS Keychain storage | Web uses env var / settings |
| Apple Terminal backup | Not applicable |
| iTerminal integration | Not applicable |
| Desktop deep links | Web URL routing instead |

---

## 17. Risk Register

| Risk | Severity | Mitigation |
|------|----------|-----------|
| NIM tool calling inconsistency (some models) | High | Tested and confirmed working models; only expose tool-capable models in UI |
| Long-running tool loops time out | High | 10-min timeout configured; stream keep-alive pings; incremental UI updates |
| Large file operations (>10MB) | Medium | Chunked reading; max size limits; spill to temp files |
| Bash execution security (command injection) | High | Port full 160KB bash security logic from original; sandbox option |
| SSE connection drops | Medium | Auto-reconnect with last-event-id; opaque state recovery |
| NIM API rate limits | Medium | Implement retry with exponential backoff (already in OpenAI SDK) |
| Context window exhaustion (before compact triggers) | Medium | Compact at 75% capacity; test with long sessions |
| Streaming tool args malformed JSON | Low | Accumulate full arg string before parsing; validate with Zod |
| Multi-agent deadlock | Low | Max depth limit; timeout per sub-agent; abort controller chain |
| SQLite contention (concurrent sessions) | Low | WAL mode; connection pooling |

---

## 18. Implementation Checklist

### Phase 1 — Foundation
- [ ] Init Turborepo monorepo with pnpm
- [ ] Create `packages/nim-sdk` package
- [ ] Implement `createNIMClient()` with OpenAI SDK
- [ ] Implement `toolToNIMSchema()` converter
- [ ] Implement `messagesToOpenAI()` message mapper
- [ ] Implement `parseNIMStream()` SSE parser
- [ ] Create Next.js `apps/web` project
- [ ] Install shadcn/ui + Tailwind
- [ ] Implement `/api/chat` SSE endpoint (minimal)
- [ ] Build `ChatWindow.tsx` with SSE consumer
- [ ] Build `MessageList.tsx` + `MessageItem.tsx`
- [ ] Build `InputArea.tsx`
- [ ] E2E test: send message → stream → display

### Phase 2 — Core Tools
- [ ] Port `Tool.ts` interface (remove Ink, keep logic)
- [ ] Port `ConversationEngine.ts` from `QueryEngine.ts`
- [ ] Port `query.ts` loop (NIM-adapted)
- [ ] Implement `BashTool.ts` (server-side)
- [ ] Implement `FileReadTool.ts`
- [ ] Implement `FileWriteTool.ts`
- [ ] Implement `FileEditTool.ts`
- [ ] Implement `GlobTool.ts`
- [ ] Implement `GrepTool.ts`
- [ ] Wire tools into conversation loop
- [ ] Build `ToolCallDisplay.tsx` component
- [ ] Build `BashOutput.tsx` terminal display
- [ ] Build `FileDiff.tsx` edit visualization

### Phase 3 — Permissions
- [ ] Port `permissions.ts` (core logic)
- [ ] Port `yoloClassifier.ts`
- [ ] Port `bashClassifier.ts`
- [ ] Port `filesystem.ts`
- [ ] Implement permission request SSE event
- [ ] Build `PermissionDialog.tsx` component
- [ ] Implement allow-once / allow-always / deny
- [ ] Persist permission rules in SQLite
- [ ] Test all permission modes

### Phase 4 — Sessions
- [ ] Set up SQLite DB + schema
- [ ] Implement `SessionStorage` class
- [ ] Implement auto-save after each turn
- [ ] Implement session list API
- [ ] Implement session resume API
- [ ] Build `SessionSidebar.tsx`
- [ ] Build `SessionListItem.tsx`
- [ ] Test: resume after browser close/reopen

### Phase 5 — Remaining Tools
- [ ] `WebFetchTool.ts`
- [ ] `WebSearchTool.ts`
- [ ] `NotebookEditTool.ts`
- [ ] `AgentTool.ts` (sub-agent)
- [ ] `AskUserQuestionTool.ts` + UI
- [ ] `EnterPlanModeTool.ts`
- [ ] `ExitPlanModeTool.ts`
- [ ] `TodoWriteTool.ts` + UI
- [ ] `ConfigTool.ts`
- [ ] `LSPTool.ts`
- [ ] `TaskTools.ts` (all 5)
- [ ] `SendMessageTool.ts`
- [ ] `BriefTool.ts`
- [ ] `WorktreeTools.ts`
- [ ] `ToolSearchTool.ts`
- [ ] `SleepTool.ts`
- [ ] `CronTools.ts` (3)
- [ ] `MCPTool.ts` + MCP client

### Phase 6 — Advanced
- [ ] Auto-compact implementation
- [ ] Port hooks system (PreToolUse, PostToolUse)
- [ ] Port multi-agent swarm
- [ ] Port coordinator mode
- [ ] Slash commands as chat commands
- [ ] Port memory system (CLAUDE.md)
- [ ] Port skill system
- [ ] MCP server config UI

### Phase 7 — UI Polish
- [ ] `ModelPicker.tsx` with all NIM models
- [ ] `StatusBar.tsx` (model/tokens/cost)
- [ ] `SettingsPanel.tsx`
- [ ] `FileBrowser.tsx` sidebar
- [ ] Code block Shiki highlighting
- [ ] Dark/light theme
- [ ] Mobile responsive layout
- [ ] Keyboard shortcuts
- [ ] Session search
- [ ] Export conversation (MD/JSON)
- [ ] `AgentProgress.tsx` multi-agent status
- [ ] `ContextVisualization.tsx` usage bar

### Phase 8 — Testing & Deploy
- [ ] Unit tests: NIM SDK
- [ ] Unit tests: ConversationEngine
- [ ] Unit tests: Each tool
- [ ] Integration tests: full chat loop
- [ ] E2E tests (Playwright)
- [ ] Security review: bash injection, path traversal
- [ ] Docker compose (web + server)
- [ ] `.env.example` documentation
- [ ] `README.md` with setup instructions
- [ ] Deployment guide (Vercel / self-hosted)

---

*End of Implementation Plan*

**NVIDIA NIM API Key in use:** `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`  
**Confirmed working models with tool calling:** `nvidia/llama-3.1-nemotron-ultra-253b-v1`, `nvidia/llama-3.3-nemotron-super-49b-v1`, `qwen/qwen3-coder-480b-a35b-instruct`
