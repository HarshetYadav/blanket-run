import { useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { DemoBanner } from '../DemoBanner'
import { Sidebar } from './Sidebar'

const ROUTE_TITLES: Record<string, string> = {
  '/dashboard': 'Dashboard',
  '/inventory': 'Donation Inventory',
  '/requests': 'Shelter Requests',
  '/matches': 'Smart Matching',
  '/deliveries': 'Delivery Board',
  '/impact': 'Impact Analytics',
  '/activity': 'Activity Log',
}

export function AppLayout() {
  const [collapsed, setCollapsed] = useState(false)
  const location = useLocation()
  const { user } = useAuth()

  const title = Object.entries(ROUTE_TITLES).find(([path]) =>
    location.pathname === path || location.pathname.startsWith(path + '/')
  )?.[1] ?? 'Blanket Run'

  return (
    <div className="min-h-screen bg-[#F5F7FA] flex">
      <Sidebar collapsed={collapsed} onToggle={() => setCollapsed(c => !c)} />

      <div className={`flex-1 flex flex-col min-w-0 transition-all duration-200 ${collapsed ? 'ml-16' : 'ml-60'}`}>
        {/* Top bar */}
        <header className="sticky top-0 z-20 bg-white border-b border-slate-200 px-6 py-3 flex items-center justify-between">
          <div>
            <h1 className="text-lg font-semibold text-[#172B4D]">{title}</h1>
            <p className="text-xs text-[#64748B]">
              {location.pathname.split('/').filter(Boolean).map((p, i, arr) => (
                <span key={i}>
                  {i > 0 && ' / '}
                  <span className={i === arr.length - 1 ? 'text-[#172B4D] font-medium' : ''}>
                    {p.charAt(0).toUpperCase() + p.slice(1)}
                  </span>
                </span>
              ))}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <DemoBanner compact />
            {user && (
              <div className="hidden sm:flex items-center gap-2 text-sm text-[#64748B]">
                <span>{user.name}</span>
              </div>
            )}
          </div>
        </header>

        {/* Demo banner full */}
        <DemoBanner />

        {/* Main content */}
        <main className="flex-1 p-6 max-w-screen-xl mx-auto w-full">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
