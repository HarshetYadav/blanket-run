import { useQuery } from '@tanstack/react-query'
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Package,
  Truck,
  Users,
  Zap,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import {
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import * as api from '../api/demoApi'
import { urgencyBadge, statusBadge } from '../components/ui/Badge'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card'
import { EmptyState, ErrorState, LoadingState } from '../components/ui/EmptyState'
import { KpiCard } from '../components/ui/KpiCard'
import { useAuth } from '../context/AuthContext'
import { DEMO_IMPACT } from '../data/demoData'

function timeAgo(ts: string) {
  const diff = Date.now() - new Date(ts).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  return `${Math.floor(hrs / 24)}d ago`
}

const PIE_COLORS = ['#142B45', '#426585', '#F59E42', '#16A34A', '#D97706', '#DC2626', '#64748B']

export function DashboardPage() {
  const { user } = useAuth()

  const { data: kpis, isLoading: kpiLoading, error: kpiError, refetch } = useQuery({
    queryKey: ['dashboard-kpis'],
    queryFn: api.getDashboardKPIs,
  })

  const { data: urgentRequests } = useQuery({
    queryKey: ['requests', { urgency: 'Critical' }],
    queryFn: () => api.getRequests({ urgency: 'Critical', status: 'OPEN' }),
  })

  const { data: activeDeliveries } = useQuery({
    queryKey: ['deliveries', { status: 'IN_TRANSIT' }],
    queryFn: () => api.getDeliveries({ status: 'IN_TRANSIT' }),
  })

  const { data: recentActivity } = useQuery({
    queryKey: ['activity'],
    queryFn: () => api.getActivity(8),
  })

  const { data: highRequests } = useQuery({
    queryKey: ['requests', { urgency: 'High' }],
    queryFn: () => api.getRequests({ urgency: 'High', status: 'OPEN' }),
  })

  if (kpiLoading) return <LoadingState rows={6} />
  if (kpiError) return <ErrorState onRetry={refetch} />

  const allUrgent = [...(urgentRequests ?? []), ...(highRequests ?? [])].slice(0, 5)

  return (
    <div className="space-y-6">
      {/* Welcome */}
      <div>
        <h2 className="text-xl font-bold text-[#172B4D]">
          Welcome back, {user?.name?.split(' ')[0]} 👋
        </h2>
        <p className="text-sm text-[#64748B] mt-0.5">Here's what's happening across the relief network today.</p>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <KpiCard title="Available Inventory" value={kpis!.availableInventory.toLocaleString()} icon={Package} subtitle="items ready" />
        <KpiCard title="Open Requests" value={kpis!.openRequests} icon={Clock} subtitle="awaiting fulfillment" iconColor="text-blue-500" iconBg="bg-blue-50" />
        <KpiCard title="Urgent Requests" value={kpis!.urgentRequests} icon={AlertTriangle} subtitle="Critical or High" iconColor="text-red-500" iconBg="bg-red-50" />
        <KpiCard title="Active Deliveries" value={kpis!.activeDeliveries} icon={Truck} subtitle="in progress" iconColor="text-amber-500" iconBg="bg-amber-50" />
        <KpiCard title="Completed" value={kpis!.completedDeliveries} icon={CheckCircle2} subtitle="deliveries done" iconColor="text-green-500" iconBg="bg-green-50" />
        <KpiCard title="Items Delivered" value={kpis!.totalItemsDelivered.toLocaleString()} icon={Users} subtitle="total confirmed" iconColor="text-purple-500" iconBg="bg-purple-50" />
      </div>

      {/* Charts row */}
      <div className="grid md:grid-cols-2 gap-6">
        <Card>
          <CardHeader><CardTitle>Inventory by Category</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie data={DEMO_IMPACT.itemsByCategory} dataKey="count" nameKey="category" cx="50%" cy="50%" outerRadius={80} fontSize={10}>
                  {DEMO_IMPACT.itemsByCategory.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Deliveries Over Time</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={DEMO_IMPACT.deliveriesOverTime} barSize={28}>
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="count" fill="#F59E42" radius={[4, 4, 0, 0]} name="Deliveries" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Urgent requests + activity */}
      <div className="grid md:grid-cols-2 gap-6">
        {/* Urgent requests */}
        <Card>
          <CardHeader className="flex items-center justify-between">
            <CardTitle>Urgent Requests</CardTitle>
            <Link to="/requests" className="text-xs text-[#F59E42] hover:underline">View all →</Link>
          </CardHeader>
          <CardContent className="p-0">
            {allUrgent.length === 0 ? (
              <EmptyState icon={Zap} title="No urgent requests" description="All shelter requests are on track." />
            ) : (
              <div className="divide-y divide-slate-100">
                {allUrgent.map(r => (
                  <Link key={r.requestId} to={`/requests/${r.requestId}`} className="flex items-center gap-3 px-6 py-3 hover:bg-slate-50 transition-colors">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-medium text-[#172B4D] truncate">{r.shelterName}</span>
                        {urgencyBadge(r.urgency)}
                      </div>
                      <div className="text-xs text-[#64748B] mt-0.5">
                        {r.requestedQuantity - r.allocatedQuantity} {r.category} needed · {r.city}
                      </div>
                    </div>
                    <div className="text-xs text-[#64748B] flex-shrink-0">{timeAgo(r.createdAt)}</div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Recent activity */}
        <Card>
          <CardHeader className="flex items-center justify-between">
            <CardTitle>Recent Activity</CardTitle>
            <Link to="/activity" className="text-xs text-[#F59E42] hover:underline">View all →</Link>
          </CardHeader>
          <CardContent className="p-0">
            {!recentActivity || recentActivity.length === 0 ? (
              <EmptyState icon={Clock} title="No activity yet" />
            ) : (
              <div className="divide-y divide-slate-100">
                {recentActivity.map(a => (
                  <div key={a.activityId} className="flex items-start gap-3 px-6 py-3">
                    <div className="w-7 h-7 rounded-full bg-slate-100 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <Clock size={12} className="text-[#64748B]" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-[#172B4D] leading-snug">{a.description}</p>
                      <p className="text-xs text-[#64748B] mt-0.5">{timeAgo(a.timestamp)}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Active deliveries table */}
      {activeDeliveries && activeDeliveries.length > 0 && (
        <Card>
          <CardHeader className="flex items-center justify-between">
            <CardTitle>Active Deliveries</CardTitle>
            <Link to="/deliveries" className="text-xs text-[#F59E42] hover:underline">View all →</Link>
          </CardHeader>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100">
                  {['Delivery ID', 'From', 'To', 'Volunteer', 'Status', ''].map(h => (
                    <th key={h} className="px-6 py-3 text-left text-xs font-semibold text-[#64748B] uppercase tracking-wide">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {activeDeliveries.map(d => (
                  <tr key={d.deliveryId} className="hover:bg-slate-50 transition-colors">
                    <td className="px-6 py-3 font-mono text-xs text-[#64748B]">{d.deliveryId.slice(-6).toUpperCase()}</td>
                    <td className="px-6 py-3 text-[#172B4D]">{d.donationOrgName}</td>
                    <td className="px-6 py-3 text-[#172B4D]">{d.shelterName}</td>
                    <td className="px-6 py-3 text-[#64748B]">{d.volunteerName ?? '—'}</td>
                    <td className="px-6 py-3">{statusBadge(d.status)}</td>
                    <td className="px-6 py-3">
                      <Link to={`/deliveries/${d.deliveryId}`} className="text-xs text-[#F59E42] hover:underline">View</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  )
}
