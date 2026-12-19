import { useQuery } from '@tanstack/react-query'
import { BarChart3 as _BarChart3, CheckCircle2, Heart, Package, Truck, Users } from 'lucide-react'
import {
  Bar, BarChart, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis, LineChart, Line, CartesianGrid, Legend,
} from 'recharts'
import * as api from '../api/demoApi'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card'
import { ErrorState, LoadingState } from '../components/ui/EmptyState'
import { KpiCard } from '../components/ui/KpiCard'

const PIE_COLORS = ['#142B45', '#426585', '#F59E42', '#16A34A', '#D97706', '#DC2626', '#64748B']

export function ImpactPage() {
  const { data: impact, isLoading, error, refetch } = useQuery({
    queryKey: ['impact'],
    queryFn: api.getImpactMetrics,
  })

  if (isLoading) return <LoadingState rows={6} />
  if (error || !impact) return <ErrorState onRetry={refetch} />

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#172B4D]">Impact Analytics</h2>
        <p className="text-sm text-[#64748B] mt-0.5">
          Real metrics from the relief network. Data shown is from the demo dataset — labeled clearly where estimates are used.
        </p>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <KpiCard title="Items Delivered" value={impact.totalItemsDelivered.toLocaleString()} icon={Package} />
        <KpiCard title="Shelters Supported" value={impact.sheltersSupported} icon={Heart} iconColor="text-red-500" iconBg="bg-red-50" />
        <KpiCard title="Donation Centers" value={impact.donationCenters} icon={Package} iconColor="text-blue-500" iconBg="bg-blue-50" />
        <KpiCard title="Active Volunteers" value={impact.activeVolunteers} icon={Users} iconColor="text-purple-500" iconBg="bg-purple-50" />
        <KpiCard title="Deliveries Done" value={impact.completedDeliveries} icon={Truck} iconColor="text-green-500" iconBg="bg-green-50" />
        <KpiCard title="Fulfillment Rate" value={`${impact.fulfillmentRate}%`} icon={CheckCircle2} iconColor="text-amber-500" iconBg="bg-amber-50" />
      </div>

      {/* Estimated beneficiaries — clearly labeled */}
      <div className="bg-blue-50 border border-blue-200 rounded-xl p-5">
        <div className="flex items-start gap-3">
          <Heart size={20} className="text-blue-600 mt-0.5 flex-shrink-0" />
          <div>
            <div className="font-semibold text-blue-800 mb-1">Estimated People Reached</div>
            <div className="text-3xl font-bold text-blue-700 mb-1">
              ~{(impact.totalItemsDelivered * 1.2).toFixed(0)}
            </div>
            <div className="text-sm text-blue-600">
              <strong>Estimation methodology:</strong> Total items delivered × 1.2 (average items per person in relief operations).
              This is an approximation — actual impact may differ. Each shelter receives multiple item types for each resident.
            </div>
          </div>
        </div>
      </div>

      {/* Charts */}
      <div className="grid md:grid-cols-2 gap-6">
        <Card>
          <CardHeader><CardTitle>Items Delivered by Category</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={240}>
              <PieChart>
                <Pie data={impact.itemsByCategory} dataKey="count" nameKey="category" cx="50%" cy="50%" outerRadius={90} fontSize={11}>
                  {impact.itemsByCategory.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Deliveries Over Time</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={240}>
              <LineChart data={impact.deliveriesOverTime}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                <Tooltip />
                <Line type="monotone" dataKey="count" stroke="#F59E42" strokeWidth={2} dot={{ fill: '#F59E42' }} name="Deliveries" />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Requests by Urgency</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={impact.requestsByUrgency} barSize={48}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="urgency" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="count" radius={[4, 4, 0, 0]} name="Requests">
                  {impact.requestsByUrgency.map((entry, i) => {
                    const colors: Record<string, string> = { Critical: '#DC2626', High: '#F59E42', Medium: '#D97706', Low: '#16A34A' }
                    return <Cell key={i} fill={colors[entry.urgency] ?? '#64748B'} />
                  })}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Fulfillment by Shelter</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={impact.fulfillmentByShelter} layout="vertical" barSize={16}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis type="number" tick={{ fontSize: 10 }} />
                <YAxis type="category" dataKey="shelter" tick={{ fontSize: 10 }} width={120} />
                <Tooltip />
                <Legend />
                <Bar dataKey="fulfilled" fill="#16A34A" radius={[0, 4, 4, 0]} name="Fulfilled" />
                <Bar dataKey="total" fill="#e2e8f0" radius={[0, 4, 4, 0]} name="Requested" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Community impact section */}
      <Card>
        <CardHeader><CardTitle>Community Impact Summary</CardTitle></CardHeader>
        <CardContent>
          <div className="grid md:grid-cols-3 gap-6 text-center">
            {[
              { value: `${impact.donationCenters} centers`, label: 'Coordinated donation centers across Telangana', color: 'text-blue-600' },
              { value: `${impact.totalItemsDelivered.toLocaleString()} items`, label: 'Winter essentials distributed to shelters', color: 'text-green-600' },
              { value: `${impact.fulfillmentRate}%`, label: 'Average request fulfillment rate across all shelters', color: 'text-orange-600' },
            ].map(item => (
              <div key={item.label} className="p-4">
                <div className={`text-3xl font-bold ${item.color} mb-2`}>{item.value}</div>
                <div className="text-sm text-[#64748B]">{item.label}</div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
