#!/usr/bin/env bash
# NIM Code Web — Start all services (run after reboot or to restore services)
# Usage: bash scripts/start-all.sh
set -euo pipefail

PROJECT_DIR="/workspace/project/nim-code-web"
NGINX_CONF="/etc/nginx/sites-available/nim-code"

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  NIM CODE WEB — Starting All Services"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

# 1. Resurrect PM2 apps (nim-code-web + nim-code-tunnel)
echo "[1/3] Restoring PM2 processes..."
pm2 resurrect 2>/dev/null || pm2 start "$PROJECT_DIR/ecosystem.config.js" --env production
pm2 start "$PROJECT_DIR/scripts/run-tunnel.sh" --name nim-code-tunnel --interpreter bash 2>/dev/null || true
pm2 save
pm2 list

# 2. Start/reload Nginx
echo "[2/3] Starting Nginx..."
if [ -f "$NGINX_CONF" ]; then
    nginx -s reload 2>/dev/null || nginx
    echo "      Nginx running on port 80"
else
    echo "      ⚠ Nginx config not found — run scripts/setup.sh first"
fi

# 3. Get tunnel URL
echo "[3/3] Tunnel URL:"
sleep 5
TUNNEL_URL=$(grep -oP 'https://[a-zA-Z0-9-]+\.trycloudflare\.com' \
    /root/.pm2/logs/nim-code-tunnel-error.log 2>/dev/null | tail -1 || \
    cat "$PROJECT_DIR/logs/tunnel-url.txt" 2>/dev/null || echo "starting...")
echo "      $TUNNEL_URL"
echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  ✓ All services running!"
echo "  Direct:  http://localhost:3001"
echo "  Nginx:   http://YOUR_SERVER_IP:80"
echo "  Tunnel:  $TUNNEL_URL"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
