import type { Config } from 'tailwindcss'

const config: Config = {
  darkMode: 'class',
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        card: {
          DEFAULT: 'hsl(var(--card))',
          foreground: 'hsl(var(--card-foreground))',
        },
        primary: {
          DEFAULT: 'hsl(var(--primary))',
          foreground: 'hsl(var(--primary-foreground))',
        },
        secondary: {
          DEFAULT: 'hsl(var(--secondary))',
          foreground: 'hsl(var(--secondary-foreground))',
        },
        muted: {
          DEFAULT: 'hsl(var(--muted))',
          foreground: 'hsl(var(--muted-foreground))',
        },
        accent: {
          DEFAULT: 'hsl(var(--accent))',
          foreground: 'hsl(var(--accent-foreground))',
        },
        destructive: {
          DEFAULT: 'hsl(var(--destructive))',
          foreground: 'hsl(var(--destructive-foreground))',
        },
        border: 'hsl(var(--border))',
        input:  'hsl(var(--input))',
        ring:   'hsl(var(--ring))',
        nvidia: {
          50:  '#f7ffe0',
          100: '#edffc0',
          200: '#d8ff80',
          300: '#b8f040',
          400: '#96d914',
          500: '#76b900',
          600: '#5a8c00',
          700: '#406300',
          800: '#2a4200',
          900: '#182500',
          950: '#0c1400',
        },
        cyan: {
          DEFAULT: '#00d4ff',
          50:  '#e0faff',
          100: '#b3f4ff',
          200: '#66e9ff',
          300: '#00d4ff',
          400: '#00b8e0',
          500: '#008fad',
        },
        orange: {
          DEFAULT: '#ff6b35',
          400: '#ff8a5c',
          500: '#ff6b35',
          600: '#ff4500',
        },
      },
      borderRadius: {
        lg:  'var(--radius)',
        md:  'calc(var(--radius) - 2px)',
        sm:  'calc(var(--radius) - 4px)',
        xl:  'calc(var(--radius) + 4px)',
        '2xl': 'calc(var(--radius) + 8px)',
      },
      fontFamily: {
        mono: ['JetBrains Mono', 'Fira Code', 'Cascadia Code', 'Consolas', 'monospace'],
      },
      boxShadow: {
        nvidia: '0 0 20px rgba(118,185,0,0.25)',
        'nvidia-lg': '0 0 40px rgba(118,185,0,0.3)',
        cyan: '0 0 20px rgba(0,212,255,0.25)',
        orange: '0 0 20px rgba(255,107,53,0.3)',
        glass: '0 8px 32px rgba(0,0,0,0.55)',
        'glass-sm': '0 4px 16px rgba(0,0,0,0.4)',
      },
      backgroundImage: {
        'gradient-nvidia': 'linear-gradient(135deg, #76b900 0%, #5a8c00 100%)',
        'gradient-execute': 'linear-gradient(135deg, #ff6b35 0%, #ff4500 100%)',
        'gradient-cyan': 'linear-gradient(135deg, #00d4ff 0%, #0099cc 100%)',
      },
      animation: {
        'spin-slow': 'spin 3s linear infinite',
        'pulse-subtle': 'pulse 3s cubic-bezier(0.4,0,0.6,1) infinite',
        'ping-slow': 'ping 2s cubic-bezier(0,0,0.2,1) infinite',
        'fade-in':    'fadeIn 0.18s ease-out',
        'slide-up':   'slideUp 0.22s cubic-bezier(0.2,0,0,1)',
        'scale-in':   'scaleIn 0.15s ease-out',
      },
      keyframes: {
        fadeIn:  { from: { opacity: '0' }, to: { opacity: '1' } },
        slideUp: { from: { transform: 'translateY(10px)', opacity: '0' }, to: { transform: 'translateY(0)', opacity: '1' } },
        scaleIn: { from: { transform: 'scale(0.95)', opacity: '0' }, to: { transform: 'scale(1)', opacity: '1' } },
      },
    },
  },
  plugins: [],
}

export default config
