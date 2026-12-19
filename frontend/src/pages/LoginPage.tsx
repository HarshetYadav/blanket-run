import { ArrowRight, Building2, Heart, Home, Shield, User } from 'lucide-react'
import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import type { UserRole } from '../types'

const ROLES: {
  role: UserRole
  label: string
  description: string
  icon: React.ComponentType<{ size?: number; className?: string }>
  color: string
  bg: string
  border: string
}[] = [
  {
    role: 'admin',
    label: 'Administrator',
    description: 'Monitor the entire relief network. Approve allocations, track deliveries, view system-wide metrics.',
    icon: Shield,
    color: 'text-purple-600',
    bg: 'bg-purple-50',
    border: 'border-purple-200 hover:border-purple-400',
  },
  {
    role: 'donation_center',
    label: 'Donation Center',
    description: 'Manage your inventory, view incoming allocation requests, and track donation impact.',
    icon: Building2,
    color: 'text-blue-600',
    bg: 'bg-blue-50',
    border: 'border-blue-200 hover:border-blue-400',
  },
  {
    role: 'shelter',
    label: 'Shelter',
    description: 'Create supply requests, track incoming deliveries, and confirm receipt of winter essentials.',
    icon: Home,
    color: 'text-green-600',
    bg: 'bg-green-50',
    border: 'border-green-200 hover:border-green-400',
  },
  {
    role: 'volunteer',
    label: 'Volunteer',
    description: 'Browse available delivery tasks, claim assignments, and help get supplies where they\'re needed.',
    icon: User,
    color: 'text-orange-600',
    bg: 'bg-orange-50',
    border: 'border-orange-200 hover:border-orange-400',
  },
]

export function LoginPage() {
  const { login, user } = useAuth()
  const navigate = useNavigate()

  useEffect(() => {
    if (user) navigate('/dashboard', { replace: true })
  }, [user, navigate])

  function handleLogin(role: UserRole) {
    login(role)
    navigate('/dashboard', { replace: true })
  }

  return (
    <div className="min-h-screen bg-[#F5F7FA] flex flex-col">
      {/* Header */}
      <div className="bg-[#142B45] text-white py-10 px-6 text-center">
        <div className="flex items-center justify-center gap-3 mb-4">
          <div className="w-10 h-10 bg-[#F59E42] rounded-xl flex items-center justify-center">
            <Heart size={20} className="text-white" />
          </div>
          <span className="text-2xl font-bold">Blanket Run</span>
        </div>
        <h1 className="text-xl font-semibold mb-2">Demo Access</h1>
        <p className="text-white/60 max-w-md mx-auto text-sm">
          Select a role to explore the platform with pre-loaded demo data. No sign-up required.
        </p>
        <div className="inline-flex items-center gap-2 mt-3 px-3 py-1.5 rounded-full bg-amber-500/20 border border-amber-400/30 text-amber-300 text-xs">
          <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
          Demo Mode — All data is simulated
        </div>
      </div>

      {/* Role cards */}
      <div className="flex-1 max-w-4xl mx-auto w-full px-6 py-12">
        <h2 className="text-center text-lg font-semibold text-[#172B4D] mb-8">Choose your role to continue</h2>
        <div className="grid md:grid-cols-2 gap-5">
          {ROLES.map(r => {
            const Icon = r.icon
            return (
              <div
                key={r.role}
                className={`group bg-white rounded-xl border-2 ${r.border} p-6 cursor-pointer transition-all shadow-sm hover:shadow-md`}
                onClick={() => handleLogin(r.role)}
              >
                <div className="flex items-start justify-between mb-4">
                  <div className={`w-12 h-12 rounded-xl ${r.bg} flex items-center justify-center`}>
                    <Icon size={24} className={r.color} />
                  </div>
                  <ArrowRight size={18} className="text-slate-300 group-hover:text-slate-500 mt-3 transition-colors" />
                </div>
                <h3 className="text-base font-semibold text-[#172B4D] mb-1.5">{r.label}</h3>
                <p className="text-sm text-[#64748B] leading-relaxed">{r.description}</p>
                <button
                  className={`mt-4 w-full py-2 rounded-lg text-sm font-medium ${r.bg} ${r.color} hover:opacity-80 transition-opacity`}
                  onClick={() => handleLogin(r.role)}
                >
                  Enter as {r.label}
                </button>
              </div>
            )
          })}
        </div>

        <p className="text-center text-xs text-[#64748B] mt-8">
          Production deployment uses Amazon Cognito for real authentication.
          Demo credentials never reach a real authentication system.
        </p>
      </div>
    </div>
  )
}
