'use client'

import { cn } from '@/lib/utils'
import type { PendingPermission } from '@/store/chatStore'
import { Shield, Terminal, FileText, AlertTriangle, X, Lock, ShieldAlert } from 'lucide-react'

interface PermissionDialogProps {
  permission: PendingPermission
  onResolve: (requestId: string, decision: 'allow_once' | 'allow_always' | 'deny') => void
}

type Risk = PendingPermission['risk']

const RISK_CONFIG: Record<Risk, {
  label: string
  badgeClass: string
  borderColor: string
  bgColor: string
  headerBg: string
  glowColor: string
  icon: React.ReactNode
}> = {
  low: {
    label:       'LOW RISK',
    badgeClass:  'badge-green',
    borderColor: 'rgba(118,185,0,0.25)',
    bgColor:     'rgba(118,185,0,0.04)',
    headerBg:    'rgba(118,185,0,0.06)',
    glowColor:   'rgba(118,185,0,0.15)',
    icon:        <Shield className="h-4 w-4" style={{ color: 'var(--nvidia)' }} />,
  },
  medium: {
    label:       'MEDIUM RISK',
    badgeClass:  'badge-amber',
    borderColor: 'rgba(245,158,11,0.3)',
    bgColor:     'rgba(245,158,11,0.04)',
    headerBg:    'rgba(245,158,11,0.06)',
    glowColor:   'rgba(245,158,11,0.18)',
    icon:        <AlertTriangle className="h-4 w-4" style={{ color: 'var(--amber)' }} />,
  },
  high: {
    label:       'HIGH RISK',
    badgeClass:  'badge-red',
    borderColor: 'rgba(249,115,22,0.3)',
    bgColor:     'rgba(249,115,22,0.04)',
    headerBg:    'rgba(249,115,22,0.07)',
    glowColor:   'rgba(249,115,22,0.2)',
    icon:        <ShieldAlert className="h-4 w-4" style={{ color: 'var(--orange)' }} />,
  },
  critical: {
    label:       'CRITICAL',
    badgeClass:  'badge-red',
    borderColor: 'rgba(239,68,68,0.35)',
    bgColor:     'rgba(239,68,68,0.05)',
    headerBg:    'rgba(239,68,68,0.08)',
    glowColor:   'rgba(239,68,68,0.25)',
    icon:        <AlertTriangle className="h-4 w-4" style={{ color: 'var(--red)' }} />,
  },
}

export function PermissionDialog({ permission, onResolve }: PermissionDialogProps) {
  const cfg = RISK_CONFIG[permission.risk] ?? RISK_CONFIG.medium

  return (
    /* Full-screen overlay */
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4 animate-fade-in"
      style={{ background: 'rgba(0,0,0,0.75)', backdropFilter: 'blur(6px)' }}
    >
      <div
        className="w-full max-w-sm sm:max-w-md rounded-2xl overflow-hidden animate-scale-in"
        style={{
          background: 'var(--nova-card)',
          border: `1px solid ${cfg.borderColor}`,
          boxShadow: `0 0 40px ${cfg.glowColor}, 0 24px 64px rgba(0,0,0,0.7)`,
        }}
      >
        {/* ── Header ─────────────────────────────────────────────────────── */}
        <div
          className="flex items-center gap-3 px-5 py-4"
          style={{
            background: cfg.headerBg,
            borderBottom: `1px solid ${cfg.borderColor}`,
          }}
        >
          <div
            className="flex items-center justify-center w-9 h-9 rounded-xl"
            style={{ background: 'var(--nova-surface)', border: '1px solid var(--nova-border)' }}
          >
            {cfg.icon}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[13px] font-semibold" style={{ color: 'var(--nova-text)' }}>
                Permission Required
              </span>
              <span className={cn('badge', cfg.badgeClass)}>{cfg.label}</span>
            </div>
            <div className="text-[10px] font-mono mt-0.5" style={{ color: 'var(--nova-text-3)' }}>
              ID: {permission.requestId.slice(0, 8)}…
            </div>
          </div>
          <button
            onClick={() => onResolve(permission.requestId, 'deny')}
            className="btn-ghost flex items-center justify-center w-8 h-8 shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* ── Body ───────────────────────────────────────────────────────── */}
        <div className="px-5 py-4 space-y-4">
          {/* Tool name */}
          <div
            className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl"
            style={{ background: 'var(--nova-surface)', border: '1px solid var(--nova-border)' }}
          >
            {permission.toolName.toLowerCase().includes('bash')
              ? <Terminal className="h-4 w-4 shrink-0" style={{ color: 'var(--orange)' }} />
              : <FileText className="h-4 w-4 shrink-0" style={{ color: 'var(--cyan)' }} />
            }
            <div>
              <div className="text-[9px] font-bold tracking-[0.15em] text-[var(--nova-text-3)] uppercase mb-0.5">
                Tool
              </div>
              <div className="text-[13px] font-bold font-mono" style={{ color: 'var(--nova-text)' }}>
                {permission.toolName}
              </div>
            </div>
          </div>

          {/* Description */}
          <div>
            <div className="text-[9px] font-bold tracking-[0.15em] text-[var(--nova-text-3)] uppercase mb-1.5">
              Description
            </div>
            <p className="text-[13px] leading-relaxed" style={{ color: 'var(--nova-text)' }}>
              {permission.description}
            </p>
          </div>

          {/* Command */}
          {permission.command && (
            <div>
              <div className="text-[9px] font-bold tracking-[0.15em] text-[var(--nova-text-3)] uppercase mb-1.5">
                Command
              </div>
              <pre
                className="text-[11px] font-mono p-3 rounded-xl overflow-x-auto whitespace-pre-wrap break-all"
                style={{
                  background: 'rgba(0,0,0,0.3)',
                  border: '1px solid var(--nova-border)',
                  color: 'var(--nova-text)',
                }}
              >
                {permission.command}
              </pre>
            </div>
          )}

          {/* File path */}
          {permission.filePath && (
            <div>
              <div className="text-[9px] font-bold tracking-[0.15em] text-[var(--nova-text-3)] uppercase mb-1.5">
                File Path
              </div>
              <div
                className="flex items-center gap-2 px-3 py-2 rounded-lg text-[12px] font-mono"
                style={{
                  background: 'rgba(34,211,238,0.05)',
                  border: '1px solid rgba(34,211,238,0.15)',
                  color: 'var(--cyan)',
                }}
              >
                <Lock className="h-3 w-3 shrink-0" />
                <span className="truncate">{permission.filePath}</span>
              </div>
            </div>
          )}
        </div>

        {/* ── Actions ────────────────────────────────────────────────────── */}
        <div
          className="flex items-center gap-2 px-5 py-4"
          style={{ borderTop: '1px solid var(--nova-border)' }}
        >
          {/* Deny */}
          <button
            onClick={() => onResolve(permission.requestId, 'deny')}
            className="btn-danger flex-1 py-2.5 text-[12px] font-semibold"
          >
            Deny
          </button>

          {/* Allow Once */}
          <button
            onClick={() => onResolve(permission.requestId, 'allow_once')}
            className="btn-ghost flex-1 py-2.5 text-[12px] font-semibold"
            style={{ border: '1px solid var(--nova-border-2)' }}
          >
            Allow Once
          </button>

          {/* Always Allow */}
          <button
            onClick={() => onResolve(permission.requestId, 'allow_always')}
            className="btn-primary flex-1 py-2.5 text-[12px] font-semibold"
          >
            Always Allow
          </button>
        </div>
      </div>
    </div>
  )
}
