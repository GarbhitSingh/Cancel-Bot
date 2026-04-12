#!/usr/bin/env bash
# Wrapper script for PM2 to run cloudflared tunnel
exec /usr/local/bin/cloudflared tunnel \
    --url http://localhost:3001 \
    --no-autoupdate \
    --loglevel info
