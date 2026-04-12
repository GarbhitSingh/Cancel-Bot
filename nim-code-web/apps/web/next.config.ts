import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  // Required: server-side packages that use Node.js APIs
  serverExternalPackages: ['better-sqlite3', 'ripgrep-bin'],

  // Environment variables exposed to the browser
  env: {
    NEXT_PUBLIC_APP_NAME: 'NIM Code',
    NEXT_PUBLIC_APP_VERSION: '1.0.0',
  },

  // Increase streaming timeout for long agentic runs
  experimental: {
    serverActions: {
      bodySizeLimit: '10mb',
    },
  },
}

export default nextConfig
