#!/usr/bin/env bash
# NIM Code Web — Cloudflare Tunnel (tryCloudflare, no account needed)
# Usage: bash scripts/cloudflare-tunnel.sh [--port 3000]
set -euo pipefail

PORT="${2:-3001}"
LOG_DIR="/workspace/project/nim-code-web/logs"
TUNNEL_LOG="$LOG_DIR/cloudflare-tunnel.log"
TUNNEL_URL_FILE="$LOG_DIR/tunnel-url.txt"

mkdir -p "$LOG_DIR"

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  NIM CODE WEB — Cloudflare Tunnel (tryCloudflare)"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

# Check cloudflared is available
if ! command -v cloudflared &>/dev/null; then
    echo "[ERROR] cloudflared not found. Installing..."
    curl -fsSL https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64 \
        -o /usr/local/bin/cloudflared
    chmod +x /usr/local/bin/cloudflared
    echo "       cloudflared installed at /usr/local/bin/cloudflared"
fi

echo "[1/3] Checking app is running on port $PORT..."
HTTP_CODE=$(curl -s -o /dev/null -w "%{http_code}" http://localhost:$PORT/api/models 2>/dev/null || echo "000")
if [ "$HTTP_CODE" != "200" ]; then
    echo "      ⚠ App not responding (HTTP $HTTP_CODE). Start it first:"
    echo "        pm2 start ecosystem.config.js --env production"
    echo "      Attempting tunnel anyway..."
fi

# Kill any existing tunnel
pkill -f "cloudflared tunnel" 2>/dev/null || true
sleep 1

echo "[2/3] Starting Cloudflare tunnel → localhost:$PORT"
echo "      (This uses tryCloudflare — no Cloudflare account needed)"
echo "      Log: $TUNNEL_LOG"
echo ""

# Start tunnel in background, capture output
> "$TUNNEL_LOG"
cloudflared tunnel --url "http://localhost:$PORT" \
    --no-autoupdate \
    --loglevel info \
    2>&1 | tee "$TUNNEL_LOG" &

TUNNEL_PID=$!
echo "      Tunnel PID: $TUNNEL_PID"

# Wait for tunnel URL to appear in log (up to 30s)
echo "[3/3] Waiting for tunnel URL..."
TUNNEL_URL=""
for i in $(seq 1 30); do
    sleep 1
    TUNNEL_URL=$(grep -oP 'https://[a-zA-Z0-9-]+\.trycloudflare\.com' "$TUNNEL_LOG" 2>/dev/null | head -1 || true)
    if [ -n "$TUNNEL_URL" ]; then
        break
    fi
    printf "."
done
echo ""

if [ -n "$TUNNEL_URL" ]; then
    echo "$TUNNEL_URL" > "$TUNNEL_URL_FILE"

    echo ""
    echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
    echo "  ✓ Tunnel active!"
    echo ""
    echo "  Public HTTPS URL: $TUNNEL_URL"
    echo "  URL saved to:     $TUNNEL_URL_FILE"
    echo ""
    echo "  ⚡ Share this URL — it's publicly accessible!"
    echo "  ℹ  URL changes each time the tunnel restarts."
    echo "     For a persistent URL, use DuckDNS + Nginx on port 80."
    echo ""
    echo "  To stop:  pkill -f 'cloudflared tunnel'"
    echo "  To check: cat $TUNNEL_URL_FILE"
    echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

    # Health check through tunnel
    echo ""
    echo "  Running remote health check..."
    sleep 2
    REMOTE_CODE=$(curl -s -o /dev/null -w "%{http_code}" "$TUNNEL_URL/api/models" 2>/dev/null || echo "000")
    if [ "$REMOTE_CODE" = "200" ]; then
        echo "  ✓ Remote health check passed (HTTP $REMOTE_CODE)"
    else
        echo "  ⚠ Remote health check returned HTTP $REMOTE_CODE"
        echo "    (Tunnel may still be warming up — try again in 10s)"
    fi
else
    echo ""
    echo "  ⚠ Could not detect tunnel URL after 30s."
    echo "  Check log: tail -f $TUNNEL_LOG"
    echo "  Tunnel may still be starting — watch the log for:"
    echo "    'https://xxxx.trycloudflare.com'"
fi

echo ""
# Keep script alive so tunnel runs in foreground (Ctrl+C to stop)
echo "  Press Ctrl+C to stop the tunnel."
wait $TUNNEL_PID
