import { useQuery } from '@tanstack/react-query'
import { Activity, AlertTriangle, CheckCircle, Package, Truck, User } from 'lucide-react'
import * as api from '../api/demoApi'
import { Card } from '../components/ui/Card'
import { EmptyState, ErrorState, LoadingState } from '../components/ui/EmptyState'

const EVENT_ICONS: Record<string, { icon: typeof Activity; color: string }> = {
  DONATION_CREATED: { icon: Package, color: 'bg-blue-100 text-blue-600' },
  REQUEST_CREATED: { icon: AlertTriangle, color: 'bg-orange-100 text-orange-600' },
  ALLOCATION_APPROVED: { icon: CheckCircle, color: 'bg-green-100 text-green-600' },
  TASK_CLAIMED: { icon: User, color: 'bg-purple-100 text-purple-600' },
  PICKUP_CONFIRMED: { icon: Truck, color: 'bg-amber-100 text-amber-600' },
  IN_TRANSIT: { icon: Truck, color: 'bg-amber-100 text-amber-600' },
  DELIVERED: { icon: CheckCircle, color: 'bg-green-100 text-green-600' },
  DELIVERY_CONFIRMED: { icon: CheckCircle, color: 'bg-green-100 text-green-600' },
}

function timeAgo(ts: string) {
  const diff = Date.now() - new Date(ts).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 60) return `${mins} minutes ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs} hours ago`
  const days = Math.floor(hrs / 24)
  return `${days} days ago`
}

function formatDate(ts: string) {
  return new Date(ts).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

export function ActivityPage() {
  const { data: activities, isLoading, error, refetch } = useQuery({
    queryKey: ['activity'],
    queryFn: () => api.getActivity(50),
  })

  if (isLoading) return <LoadingState rows={8} />
  if (error) return <ErrorState onRetry={refetch} />

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#172B4D]">Activity Log</h2>
        <p className="text-sm text-[#64748B] mt-0.5">Chronological log of all relief network operations.</p>
      </div>

      {!activities || activities.length === 0 ? (
        <Card>
          <EmptyState icon={Activity} title="No activity yet" description="Activity will appear here as operations are performed." />
        </Card>
      ) : (
        <Card>
          <div className="divide-y divide-slate-100">
            {activities.map((a, i) => {
              const meta = EVENT_ICONS[a.eventType] ?? { icon: Activity, color: 'bg-slate-100 text-slate-500' }
              const Icon = meta.icon
              return (
                <div key={a.activityId} className="flex items-start gap-4 px-6 py-4 hover:bg-slate-50 transition-colors">
                  {/* Timeline line */}
                  <div className="relative flex-shrink-0 flex flex-col items-center">
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center ${meta.color}`}>
                      <Icon size={14} />
                    </div>
                    {i < activities.length - 1 && <div className="absolute top-8 w-px h-full bg-slate-100" />}
                  </div>
                  <div className="flex-1 min-w-0 pb-2">
                    <p className="text-sm text-[#172B4D] leading-snug">{a.description}</p>
                    <div className="flex flex-wrap items-center gap-3 mt-1">
                      {a.actorName && (
                        <span className="text-xs text-[#64748B]">by <span className="font-medium">{a.actorName}</span></span>
                      )}
                      <span className="text-xs text-[#64748B] capitalize">{a.actorRole.replace(/_/g, ' ')}</span>
                      <span className="text-xs text-[#64748B]" title={formatDate(a.timestamp)}>{timeAgo(a.timestamp)}</span>
                    </div>
                  </div>
                  <div className="text-xs text-[#64748B] flex-shrink-0 hidden sm:block">
                    {formatDate(a.timestamp)}
                  </div>
                </div>
              )
            })}
          </div>
        </Card>
      )}
    </div>
  )
}
