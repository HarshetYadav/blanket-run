import type { ReactNode } from 'react'

type Variant = 'default' | 'success' | 'warning' | 'danger' | 'info' | 'muted' | 'critical' | 'high' | 'medium' | 'low'

const variantClasses: Record<Variant, string> = {
  default: 'bg-slate-100 text-slate-700',
  success: 'bg-green-100 text-green-700',
  warning: 'bg-amber-100 text-amber-700',
  danger: 'bg-red-100 text-red-700',
  info: 'bg-blue-100 text-blue-700',
  muted: 'bg-gray-100 text-gray-500',
  critical: 'bg-red-100 text-red-700 font-semibold',
  high: 'bg-orange-100 text-orange-700',
  medium: 'bg-yellow-100 text-yellow-700',
  low: 'bg-green-100 text-green-700',
}

interface BadgeProps {
  variant?: Variant
  children: ReactNode
  className?: string
}

export function Badge({ variant = 'default', children, className = '' }: BadgeProps) {
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${variantClasses[variant]} ${className}`}>
      {children}
    </span>
  )
}

export function urgencyBadge(urgency: string) {
  const map: Record<string, Variant> = { Critical: 'critical', High: 'high', Medium: 'medium', Low: 'low' }
  return <Badge variant={map[urgency] ?? 'default'}>{urgency}</Badge>
}

export function statusBadge(status: string) {
  const map: Record<string, Variant> = {
    ACTIVE: 'success', DEPLETED: 'muted', CANCELLED: 'danger',
    OPEN: 'info', PARTIAL: 'warning', FULFILLED: 'success',
    AVAILABLE: 'info', ASSIGNED: 'warning', PICKED_UP: 'warning',
    IN_TRANSIT: 'warning', DELIVERED: 'success', CONFIRMED: 'success',
    RESERVED: 'info', IN_TRANSIT_alloc: 'warning',
  }
  const labels: Record<string, string> = {
    IN_TRANSIT: 'In Transit', PICKED_UP: 'Picked Up',
  }
  return <Badge variant={map[status] ?? 'default'}>{labels[status] ?? status.replace(/_/g, ' ')}</Badge>
}
