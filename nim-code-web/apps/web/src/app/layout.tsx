import type { Metadata, Viewport } from 'next'
import '../styles/globals.css'

export const metadata: Metadata = {
  title: 'NOVA — AI Mission Control',
  description: 'Agentic AI coding platform powered by NVIDIA NIM. Execute tasks, manipulate files, browse the web, and ship code — from one mission control.',
  icons: { icon: '/favicon.ico' },
  applicationName: 'NOVA',
  keywords: ['AI', 'coding agent', 'NVIDIA NIM', 'mission control'],
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,   // prevent pinch-zoom on mobile
  userScalable: false,
  themeColor: '#070D1B',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="antialiased">
        {children}
      </body>
    </html>
  )
}
