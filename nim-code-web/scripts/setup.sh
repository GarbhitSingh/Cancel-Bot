#!/usr/bin/env bash
# NIM Code Web — Full setup script
# Usage: bash scripts/setup.sh [--domain YOUR.duckdns.org]
set -euo pipefail

PROJECT_DIR="/workspace/project/nim-code-web"
APP_DIR="$PROJECT_DIR/apps/web"
LOG_DIR="$PROJECT_DIR/logs"
NGINX_CONF="/etc/nginx/sites-available/nim-code"
DOMAIN="${2:-nim-code.duckdns.org}"

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  NIM CODE WEB — Setup Script"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

# ── 1. Create log directory ───────────────────────────────────────────────────
mkdir -p "$LOG_DIR"

# ── 2. Install dependencies ───────────────────────────────────────────────────
echo "[1/6] Installing dependencies…"
cd "$PROJECT_DIR"
pnpm install --frozen-lockfile || pnpm install

# ── 3. Build Next.js ──────────────────────────────────────────────────────────
echo "[2/6] Building Next.js app…"
cd "$APP_DIR"
NEXT_TELEMETRY_DISABLED=1 npx next build

# ── 4. Start PM2 ─────────────────────────────────────────────────────────────
echo "[3/6] Starting application with PM2…"
cd "$PROJECT_DIR"
pm2 delete nim-code-web 2>/dev/null || true
pm2 start ecosystem.config.js --env production
pm2 save
echo "      App running on http://localhost:3001"

# ── 5. Configure Nginx ────────────────────────────────────────────────────────
echo "[4/6] Configuring Nginx for domain: $DOMAIN"

# Substitute domain into nginx config
sed "s/YOUR_DOMAIN.duckdns.org/$DOMAIN/g" "$PROJECT_DIR/nginx/nim-code.conf" > "$NGINX_CONF"

# Enable the site
if [ -d /etc/nginx/sites-enabled ]; then
    ln -sf "$NGINX_CONF" /etc/nginx/sites-enabled/nim-code 2>/dev/null || true
    rm -f /etc/nginx/sites-enabled/default 2>/dev/null || true
fi

# Test nginx config
nginx -t && echo "      Nginx config valid"

# Start/reload nginx
if command -v systemctl &>/dev/null && systemctl is-active nginx &>/dev/null; then
    systemctl reload nginx
else
    nginx -s reload 2>/dev/null || nginx
fi
echo "      Nginx running on port 80"

# ── 6. Health check ───────────────────────────────────────────────────────────
echo "[5/6] Running health check…"
sleep 3
HTTP_CODE=$(curl -s -o /dev/null -w "%{http_code}" http://localhost:3001/api/models 2>/dev/null || echo "000")
if [ "$HTTP_CODE" = "200" ]; then
    echo "      ✓ Health check passed (HTTP $HTTP_CODE)"
else
    echo "      ⚠ Health check returned HTTP $HTTP_CODE — check logs: pm2 logs nim-code-web"
fi

# ── 7. PM2 status ────────────────────────────────────────────────────────────
echo "[6/6] PM2 process status:"
pm2 list

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  ✓ Setup complete!"
echo ""
echo "  Local:    http://localhost:3001"
echo "  Via Nginx: http://$DOMAIN  (requires DNS/port 80 open)"
echo ""
echo "  Next steps:"
echo "  1. Point $DOMAIN to this machine's IP in DuckDNS"
echo "  2. Run: bash scripts/cloudflare-tunnel.sh  (for HTTPS backup)"
echo "  3. Run: pm2 startup  to auto-restart on reboot"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
