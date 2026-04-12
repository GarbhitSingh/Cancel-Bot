# NIM Code Web — Full Deployment Summary

> Build date: 2026-04-11  
> Status: **LIVE** — all systems operational

---

## 🌐 Access URLs

| Method | URL | Status |
|--------|-----|--------|
| Direct (PM2) | `http://localhost:3001` | ✅ Online |
| Nginx (port 80) | `http://YOUR_SERVER_IP` | ✅ Online |
| DuckDNS domain | `http://nim-code.duckdns.org` | Configure below |
| Cloudflare Tunnel | `https://erp-musicians-seafood-contest.trycloudflare.com` | ✅ Live HTTPS |

> **Note:** The tryCloudflare URL changes every time the tunnel restarts.  
> Save it from: `cat logs/tunnel-url.txt` or `pm2 logs nim-code-tunnel --lines 20`

---

## 🏗️ Architecture

```
Browser
  │
  ├── Cloudflare Edge (HTTPS) ──► cloudflared (PM2: nim-code-tunnel)
  │                                    │
  └── DuckDNS → Your IP → Port 80     │
                    │                  │
                  Nginx ───────────────┘
                    │
              localhost:3001
                    │
           Next.js 15 App (PM2: nim-code-web)
                    │
            ┌───────┴───────┐
            │               │
       NIM API          SQLite DB
  integrate.api.nvidia.com   ~/.nim-code/sessions.db
```

### Stack
- **Runtime**: Node.js 22 + Next.js 15 App Router
- **Process Manager**: PM2 v6 (fork mode, autorestart)
- **Reverse Proxy**: Nginx 1.18 with SSE-optimized config
- **Tunnel**: Cloudflare cloudflared (tryCloudflare, no account)
- **AI API**: NVIDIA NIM (OpenAI-compatible, 8 models)
- **Session Storage**: SQLite via better-sqlite3
- **State**: Zustand + Immer (browser)
- **Monorepo**: Turborepo + pnpm workspaces

---

## 🤖 AI Models (8 Total)

| Model | ID | Tier | Tool Calling | Thinking | Context |
|-------|-----|------|-------------|----------|---------|
| **Nemotron Ultra 253B** ⭐ | `nvidia/llama-3.1-nemotron-ultra-253b-v1` | Ultra | ✅ | ❌ | 128K |
| Qwen3 Coder 480B | `qwen/qwen3-coder-480b-a35b-instruct` | Ultra | ✅ | ❌ | 131K |
| Mistral Large 3 675B | `mistralai/mistral-large-3-675b-instruct-2512` | Ultra | ✅ | ❌ | 128K |
| Nemotron Super 49B | `nvidia/llama-3.3-nemotron-super-49b-v1` | Super | ✅ | ❌ | 128K |
| Llama 3.1 405B | `meta/llama-3.1-405b-instruct` | Super | ✅ | ❌ | 131K |
| Kimi K2 Thinking | `moonshotai/kimi-k2-thinking` | Super | ✅ | ✅ | 131K |
| Llama 3.3 70B | `meta/llama-3.3-70b-instruct` | Mini | ✅ | ❌ | 131K |
| QwQ 32B Reasoning | `qwen/qwq-32b` | Reasoning | ❌ | ✅ | 32K |

---

## 🧰 Agent Tools (9 Total)

| Tool | Description | Safe/Read-only |
|------|-------------|----------------|
| `bash` | Execute shell commands | ❌ Requires permission |
| `file_read` | Read any file | ✅ Yes |
| `file_edit` | Edit files (find/replace) | ❌ Requires permission |
| `file_write` | Write/create files | ❌ Requires permission |
| `glob` | File pattern matching | ✅ Yes |
| `grep` | Regex content search | ✅ Yes |
| `web_fetch` | Fetch and parse URLs | ✅ Yes |
| `todo_write` | Manage task list | ✅ Yes |
| `ask_user_question` | Ask user for input | ✅ Yes |

---

## 🎨 UI Design (Agent Portal)

**Three-panel glassmorphism layout:**

```
┌──────────────────────────────────────────────────────────┐
│  [≡] NIM CODE    ●ONLINE  Nemotron Ultra 253B    [🔔][⚙️][👤] │  ← AgentHeader
├─────────────┬────────────────────────┬────────────────────┤
│  Sessions   │                        │  Agent Status     │
│  ─────────  │    Chat / Messages     │  ──────────────   │
│  [+ New]    │                        │  Tokens: 0        │
│             │    (glassmorphism      │  Cost: $0.000     │
│  Session 1  │     message bubbles)   │  Model: Ultra     │
│  Session 2  │                        │                   │
│    ...      │                        │  [SYSTEM LOG]     │
│             │                        │  [TASKS]          │
│             ├────────────────────────┤                   │
│             │  [⚙] Model ▾  /path   │  Monospace log    │
│             │  ┌─ Task Input ──────┐ │  with cyan/green  │
│             │  │ Describe task...  │ │  /red color codes │
│             │  └─────────[EXECUTE]─┘ │                   │
├─────────────┴────────────────────────┴────────────────────┤
│  [DASHBOARD]     [AGENTS]     [HISTORY]     [SETTINGS]    │  ← BottomNav
└──────────────────────────────────────────────────────────┘
```

**Design Language:**
- Glass panels: `backdrop-filter: blur(20px) saturate(160%)`
- NVIDIA green (`#76b900`) for primary actions, status, success
- Cyan (`#00d4ff`) for streaming/active states
- Orange (`#ff6b35`) for destructive/execute actions
- JetBrains Mono for the terminal/log panel
- Animated status dot with CSS ring pulse for `ONLINE` / `INFERRING`

---

## 📁 Project Structure

```
nim-code-web/
├── apps/
│   └── web/                    # Next.js 15 App Router
│       ├── src/
│       │   ├── app/
│       │   │   ├── page.tsx    # Root → MainLayout
│       │   │   └── api/
│       │   │       ├── chat/route.ts     # POST/PATCH SSE endpoint
│       │   │       ├── models/route.ts   # GET /api/models
│       │   │       └── sessions/route.ts # GET/DELETE sessions
│       │   ├── components/
│       │   │   ├── layout/
│       │   │   │   ├── MainLayout.tsx    # 3-panel layout orchestrator
│       │   │   │   ├── AgentHeader.tsx   # Top command bar
│       │   │   │   ├── BottomNav.tsx     # Tab navigation
│       │   │   │   ├── SessionSidebar.tsx # Session list
│       │   │   │   └── AgentStatusPanel.tsx # Metrics + log
│       │   │   ├── chat/
│       │   │   │   ├── ChatWindow.tsx    # Message list + scroll
│       │   │   │   ├── MessageItem.tsx   # Individual messages
│       │   │   │   ├── TaskInput.tsx     # Input + config bar
│       │   │   │   └── PermissionDialog.tsx # Tool permission modal
│       │   │   ├── tools/
│       │   │   │   └── ToolCallDisplay.tsx # Tool call cards
│       │   │   └── ui/
│       │   │       ├── GlassCard.tsx     # Reusable glass panel
│       │   │       └── StatusDot.tsx     # Animated status indicator
│       │   ├── store/
│       │   │   └── chatStore.ts          # Zustand + Immer state
│       │   └── styles/
│       │       └── globals.css           # Glassmorphism design system
│       ├── .env → ../../.env             # Symlink to root .env
│       └── next.config.ts
├── packages/
│   ├── shared/src/
│   │   ├── sse-events.ts   # All SSE event types
│   │   └── api-types.ts    # HTTP request/response types
│   ├── nim-sdk/src/
│   │   ├── api.ts          # OpenAI client, toolToNIMSchema()
│   │   ├── models.ts       # NIM_MODELS, cost calc
│   │   └── streaming.ts    # parseNIMStream() async generator
│   └── core/src/
│       ├── ConversationEngine.ts  # Main agent loop
│       ├── Tool.ts                # Tool interface
│       ├── session/
│       │   └── storage.ts         # SQLite session CRUD
│       └── tools/
│           ├── BashTool.ts
│           ├── FileReadTool.ts
│           ├── FileEditTool.ts
│           ├── FileWriteTool.ts
│           ├── GlobTool.ts
│           ├── GrepTool.ts
│           ├── WebFetchTool.ts
│           ├── TodoWriteTool.ts
│           └── AskUserQuestionTool.ts
├── ecosystem.config.js       # PM2 app config (port 3001)
├── ecosystem.tunnel.js       # PM2 tunnel config
├── nginx/
│   ├── nim-code.conf         # Nginx vhost (port 80 → 3001)
│   └── proxy_params.conf     # SSE + static + security headers
├── scripts/
│   ├── setup.sh              # Full one-command setup
│   ├── cloudflare-tunnel.sh  # Interactive tunnel launcher
│   ├── run-tunnel.sh         # PM2 tunnel wrapper
│   └── start-all.sh          # Restore all services after reboot
├── logs/
│   ├── app-out.log           # Next.js stdout
│   ├── app-error.log         # Next.js stderr
│   ├── cloudflare-tunnel.log # Tunnel stdout
│   └── tunnel-url.txt        # Current tunnel public URL
├── .env                      # NVIDIA_API_KEY=nvapi-...
└── .npmrc                    # allow-build=better-sqlite3,ripgrep-bin
```

---

## 🔗 DuckDNS Setup (Get Permanent Domain)

1. Go to **https://www.duckdns.org** → sign in with Google/GitHub
2. Add domain: `nim-code` → gives you `nim-code.duckdns.org`
3. Copy your **token** from the dashboard
4. Find your server IP: `curl -s ifconfig.me`
5. Update DuckDNS with your IP:
   ```bash
   curl "https://www.duckdns.org/update?domains=nim-code&token=YOUR_TOKEN&ip=YOUR_IP"
   # Should return: OK
   ```
6. Open port 80 on your router/firewall and forward to this machine
7. Test: `curl http://nim-code.duckdns.org/api/models`

For **HTTPS** (once DNS resolves):
```bash
# Install certbot
apt install certbot python3-certbot-nginx -y

# Get certificate (nginx must be running on port 80)
certbot --nginx -d nim-code.duckdns.org

# Certbot will auto-edit the nginx config for HTTPS redirect + SSL
# Then reload:
nginx -s reload
```

---

## 🔐 HTTPS via Cloudflare Tunnel (Already Working!)

The Cloudflare tunnel provides **free instant HTTPS** with no domain or certificate needed.

Current URL: `https://erp-musicians-seafood-contest.trycloudflare.com`

**Get fresh URL after restart:**
```bash
cat logs/tunnel-url.txt
# or
pm2 logs nim-code-tunnel --lines 10
```

**Restart just the tunnel:**
```bash
pm2 restart nim-code-tunnel
sleep 15
pm2 logs nim-code-tunnel --lines 5
```

---

## 🚀 Day-to-Day Commands

```bash
# Status
pm2 list

# Restart app (after code changes)
cd /workspace/project/nim-code-web/apps/web
NEXT_TELEMETRY_DISABLED=1 npx next build
pm2 restart nim-code-web

# View live logs
pm2 logs nim-code-web          # App logs
pm2 logs nim-code-tunnel       # Tunnel logs (contains URL)

# Stop/Start everything
pm2 stop all
pm2 start all

# After a server reboot
bash /workspace/project/nim-code-web/scripts/start-all.sh

# Fresh full setup (rebuilds everything)
bash /workspace/project/nim-code-web/scripts/setup.sh --domain nim-code.duckdns.org

# Start fresh Cloudflare tunnel (interactive)
bash /workspace/project/nim-code-web/scripts/cloudflare-tunnel.sh
```

---

## 🌊 SSE Streaming Details

The chat API (`POST /api/chat`) streams responses as Server-Sent Events:

| Event Type | Purpose |
|------------|---------|
| `turn_start` | New assistant turn begins |
| `text_delta` | Incremental text token |
| `thinking_delta` | Chain-of-thought token (thinking models) |
| `tool_call_start` | Tool execution begins |
| `tool_call_result` | Tool output |
| `permission_request` | User approval needed (risky tools) |
| `todo_updated` | Task list changed |
| `turn_done` | Turn complete with token usage |
| `compaction` | Context window auto-summarized |
| `error` | Error event |
| `done` | Stream closed |

**Permission flow:** When a tool like `bash` requires elevated permissions:
1. Server emits `permission_request` SSE event
2. Browser shows `PermissionDialog` modal (4 risk levels, color-coded)
3. User clicks DENY / ALLOW ONCE / ALWAYS ALLOW
4. Browser sends `PATCH /api/chat` with `{ permissionId, decision }`
5. Server resolves the Promise → tool executes → stream continues

---

## 💡 Feature Highlights

1. **Auto-compact**: At 75% context window, auto-summarizes using Llama 3.3 70B, continues seamlessly
2. **Concurrent tool calls**: Read-only tool calls (file_read, glob, grep, web_fetch) run in parallel
3. **Session persistence**: All conversations stored in SQLite at `~/.nim-code/sessions.db`
4. **Thinking models**: Kimi K2 and QwQ stream chain-of-thought in collapsible panels
5. **Working directory**: Each session has a configurable working directory for file operations
6. **Cost tracking**: Real-time token usage and dollar cost displayed in Agent Status panel
7. **System log**: Real-time operation log with time-stamped cyan/green/red entries

---

*NIM Code Web — Powered by NVIDIA NIM API*  
*Built on: Next.js 15 + Turborepo + PM2 + Nginx + Cloudflare Tunnel*
