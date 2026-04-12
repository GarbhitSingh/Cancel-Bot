'use client'

import { MessageSquare, FolderOpen, Activity } from 'lucide-react'
import { cn } from '@/lib/utils'

interface MobileBottomNavProps {
  onOpenMissions: () => void
  onOpenTelemetry: () => void
  activeMissionCount: number
}

/**
 * Bottom navigation — only visible on mobile (<lg).
 * Provides quick access to hidden panels.
 */
export function MobileBottomNav({
  onOpenMissions,
  onOpenTelemetry,
  activeMissionCount,
}: MobileBottomNavProps) {
  return (
    <nav
      className="lg:hidden flex items-center justify-around shrink-0 px-2"
      style={{
        height: '54px',
        background: 'var(--nova-surface)',
        borderTop: '1px solid var(--nova-border)',
      }}
    >
      {/* Command (main screen — just indicates current position) */}
      <MobileNavBtn icon={<MessageSquare className="h-5 w-5" />} label="COMMAND" active />

      {/* Missions */}
      <MobileNavBtn
        icon={<FolderOpen className="h-5 w-5" />}
        label="MISSIONS"
        onClick={onOpenMissions}
      />

      {/* Telemetry */}
      <MobileNavBtn
        icon={<Activity className="h-5 w-5" />}
        label="STATUS"
        onClick={onOpenTelemetry}
        {...(activeMissionCount > 0 ? { badge: String(activeMissionCount) } : {})}
      />
    </nav>
  )
}

function MobileNavBtn({
  icon,
  label,
  active = false,
  onClick,
  badge,
}: {
  icon: React.ReactNode
  label: string
  active?: boolean
  onClick?: () => void
  badge?: string
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'relative flex flex-col items-center gap-1 flex-1 py-1.5 rounded-xl transition-all duration-150',
        active
          ? 'text-[var(--nvidia)]'
          : 'text-[var(--nova-text-3)] hover:text-[var(--nova-text-2)]',
      )}
    >
      <div className="relative">
        {icon}
        {badge && (
          <span
            className="absolute -top-1 -right-2 flex items-center justify-center w-4 h-4 text-[9px] font-bold rounded-full"
            style={{ background: 'var(--cyan)', color: '#000' }}
          >
            {badge}
          </span>
        )}
      </div>
      <span className="text-[9px] font-bold tracking-[0.1em]">{label}</span>
      {active && (
        <span
          className="absolute bottom-0 left-1/2 -translate-x-1/2 w-4 h-0.5 rounded-full"
          style={{ background: 'var(--nvidia)' }}
        />
      )}
    </button>
  )
}
