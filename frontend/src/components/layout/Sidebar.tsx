import {
  Activity,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Heart,
  LayoutDashboard,
  LogOut,
  Package,
  RefreshCw,
  Sparkles,
  Truck,
  User,
  FileText,
} from 'lucide-react'
import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import type { UserRole } from '../../types'

interface NavItem {
  label: string
  href: string
  icon: React.ComponentType<{ size?: number; className?: string }>
  roles: UserRole[]
}

const NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard, roles: ['admin', 'donation_center', 'shelter', 'volunteer'] },
  { label: 'Inventory', href: '/inventory', icon: Package, roles: ['admin', 'donation_center'] },
  { label: 'Requests', href: '/requests', icon: FileText, roles: ['admin', 'shelter'] },
  { label: 'Smart Matching', href: '/matches', icon: Sparkles, roles: ['admin'] },
  { label: 'Deliveries', href: '/deliveries', icon: Truck, roles: ['admin', 'volunteer', 'shelter'] },
  { label: 'Impact', href: '/impact', icon: BarChart3, roles: ['admin', 'donation_center', 'shelter', 'volunteer'] },
  { label: 'Activity', href: '/activity', icon: Activity, roles: ['admin'] },
]

const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Administrator',
  donation_center: 'Donation Center',
  shelter: 'Shelter',
  volunteer: 'Volunteer',
}

const ROLE_COLORS: Record<UserRole, string> = {
  admin: 'bg-purple-100 text-purple-700',
  donation_center: 'bg-blue-100 text-blue-700',
  shelter: 'bg-green-100 text-green-700',
  volunteer: 'bg-orange-100 text-orange-700',
}

interface SidebarProps {
  collapsed: boolean
  onToggle: () => void
}

export function Sidebar({ collapsed, onToggle }: SidebarProps) {
  const { user, logout, switchRole } = useAuth()
  const location = useLocation()
  const role = user?.role ?? 'volunteer'
  const [rolePicker, setRolePicker] = useState(false)

  const ALL_ROLES: UserRole[] = ['admin', 'donation_center', 'shelter', 'volunteer']
  const visibleItems = NAV_ITEMS.filter(item => item.roles.includes(role))

  return (
    <aside className={`fixed left-0 top-0 h-full bg-[#142B45] text-white flex flex-col transition-all duration-200 z-30 ${collapsed ? 'w-16' : 'w-60'}`}>
      {/* Logo */}
      <div className={`flex items-center border-b border-white/10 ${collapsed ? 'justify-center px-0 py-4' : 'gap-3 px-4 py-4'}`}>
        <div className="flex-shrink-0 w-8 h-8 bg-[#F59E42] rounded-lg flex items-center justify-center">
          <Heart size={16} className="text-white" />
        </div>
        {!collapsed && (
          <div>
            <span className="font-bold text-base tracking-tight">Blanket Run</span>
            <div className="text-[10px] text-white/50 leading-tight">Relief Logistics</div>
          </div>
        )}
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto py-4 px-2 space-y-0.5">
        {!collapsed && <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-widest text-white/40">Main</p>}
        {visibleItems.map(item => {
          const Icon = item.icon
          const active = location.pathname === item.href
          return (
            <Link
              key={item.href}
              to={item.href}
              title={collapsed ? item.label : undefined}
              className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${active ? 'bg-white/15 text-white' : 'text-white/70 hover:text-white hover:bg-white/10'} ${collapsed ? 'justify-center' : ''}`}
            >
              <Icon size={18} className="flex-shrink-0" />
              {!collapsed && <span>{item.label}</span>}
            </Link>
          )
        })}
      </nav>

      {/* User / Role */}
      {!collapsed && user && (
        <div className="px-3 pb-3 border-t border-white/10 pt-3 space-y-2">
          {/* Role switcher */}
          <div className="relative">
            <button
              onClick={() => setRolePicker(p => !p)}
              className="w-full flex items-center justify-between px-2 py-1.5 rounded-lg hover:bg-white/10 transition-colors group"
              title="Switch role"
            >
              <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-md ${ROLE_COLORS[role]}`}>
                {ROLE_LABELS[role]}
              </span>
              <RefreshCw size={12} className="text-white/40 group-hover:text-white/80 transition-colors" />
            </button>
            {rolePicker && (
              <div className="absolute bottom-full left-0 mb-1 w-full bg-[#1e3d5e] border border-white/15 rounded-xl overflow-hidden shadow-xl z-50">
                <p className="text-[10px] text-white/40 uppercase tracking-widest px-3 pt-2 pb-1">Switch Role</p>
                {ALL_ROLES.map(r => (
                  <button
                    key={r}
                    onClick={() => { switchRole(r); setRolePicker(false) }}
                    className={`w-full text-left px-3 py-2 text-xs hover:bg-white/10 transition-colors flex items-center gap-2 ${r === role ? 'text-white font-semibold' : 'text-white/70'}`}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${r === role ? 'bg-[#F59E42]' : 'bg-transparent'}`} />
                    {ROLE_LABELS[r]}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-full bg-[#F59E42] flex items-center justify-center flex-shrink-0">
              <User size={14} className="text-white" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium truncate">{user.name}</p>
              <p className="text-[10px] text-white/50 truncate">{user.email}</p>
            </div>
            <button onClick={logout} title="Logout" className="p-1 rounded hover:bg-white/10 text-white/50 hover:text-white transition-colors">
              <LogOut size={14} />
            </button>
          </div>
        </div>
      )}

      {/* Collapse toggle */}
      <button
        onClick={onToggle}
        className="absolute -right-3 top-20 w-6 h-6 bg-[#142B45] border border-white/20 rounded-full flex items-center justify-center hover:bg-[#1e3d5e] transition-colors"
      >
        {collapsed ? <ChevronRight size={12} className="text-white" /> : <ChevronLeft size={12} className="text-white" />}
      </button>
    </aside>
  )
}
