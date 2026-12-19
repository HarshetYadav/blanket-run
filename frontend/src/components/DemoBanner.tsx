import { useAuth } from '../context/AuthContext'
import { resetDemoData } from '../api/demoApi'
import { useQueryClient } from '@tanstack/react-query'
import type { UserRole } from '../types'

const ROLES: { role: UserRole; label: string; color: string }[] = [
  { role: 'admin', label: 'Admin', color: 'bg-purple-100 hover:bg-purple-200 text-purple-700' },
  { role: 'donation_center', label: 'Donor', color: 'bg-blue-100 hover:bg-blue-200 text-blue-700' },
  { role: 'shelter', label: 'Shelter', color: 'bg-green-100 hover:bg-green-200 text-green-700' },
  { role: 'volunteer', label: 'Volunteer', color: 'bg-orange-100 hover:bg-orange-200 text-orange-700' },
]

export function DemoBanner({ compact }: { compact?: boolean }) {
  const { user, switchRole, isDemo } = useAuth()
  const qc = useQueryClient()

  if (!isDemo) return null
  if (compact) {
    return (
      <span className="hidden md:inline-flex items-center gap-1.5 px-2 py-1 rounded-md bg-amber-50 border border-amber-200 text-xs font-medium text-amber-700">
        <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
        Demo Mode
      </span>
    )
  }

  return (
    <div className="bg-amber-50 border-b border-amber-200 px-6 py-2 flex flex-wrap items-center gap-3 text-xs">
      <span className="font-semibold text-amber-800">🎭 Demo Mode</span>
      <span className="text-amber-700">Switch role:</span>
      <div className="flex gap-1.5">
        {ROLES.map(({ role, label, color }) => (
          <button
            key={role}
            onClick={() => switchRole(role)}
            className={`px-2 py-0.5 rounded font-medium transition-colors ${color} ${user?.role === role ? 'ring-2 ring-offset-1 ring-amber-400' : ''}`}
          >
            {label}
          </button>
        ))}
      </div>
      <button
        onClick={() => { resetDemoData(); qc.invalidateQueries() }}
        className="ml-auto text-amber-700 hover:text-amber-900 underline"
      >
        Reset Demo Data
      </button>
    </div>
  )
}
