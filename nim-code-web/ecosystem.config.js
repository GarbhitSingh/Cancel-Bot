module.exports = {
  apps: [
    {
      name: 'nim-code-web',
      cwd: '/workspace/project/nim-code-web/apps/web',
      script: 'node_modules/next/dist/bin/next',
      args: 'start --port 3001',
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      max_memory_restart: '1G',
      env: {
        NODE_ENV: 'production',
        PORT: 3001,
      },
      env_production: {
        NODE_ENV: 'production',
        PORT: 3001,
      },
      log_date_format: 'YYYY-MM-DD HH:mm:ss',
      error_file: '/workspace/project/nim-code-web/logs/app-error.log',
      out_file: '/workspace/project/nim-code-web/logs/app-out.log',
      merge_logs: true,
      // Graceful shutdown for SSE connections
      kill_timeout: 5000,
      wait_ready: true,
      listen_timeout: 10000,
    },
  ],
}
