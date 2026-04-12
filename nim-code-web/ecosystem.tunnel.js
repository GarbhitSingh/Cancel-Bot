module.exports = {
  apps: [
    {
      name: 'nim-code-tunnel',
      script: '/usr/local/bin/cloudflared',
      args: 'tunnel --url http://localhost:3001 --no-autoupdate --loglevel info',
      autorestart: true,
      watch: false,
      log_date_format: 'YYYY-MM-DD HH:mm:ss',
      error_file: '/workspace/project/nim-code-web/logs/tunnel-error.log',
      out_file: '/workspace/project/nim-code-web/logs/tunnel-out.log',
      merge_logs: true,
    },
  ],
}
