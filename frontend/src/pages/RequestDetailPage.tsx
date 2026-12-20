import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, MapPin, Package, Phone, User } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import * as api from '../api/demoApi'
import { urgencyBadge, statusBadge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card'
import { ErrorState, LoadingState } from '../components/ui/EmptyState'
import { useAuth } from '../context/AuthContext'

function InfoRow({ label, value, icon: Icon }: { label: string; value: string | number; icon?: React.ComponentType<{ size?: number; className?: string }> }) {
  return (
    <div className="flex items-start gap-3 py-2 border-b border-slate-50 last:border-0">
      {Icon && <Icon size={15} className="text-[#64748B] mt-0.5 flex-shrink-0" />}
      <div className="flex-1 min-w-0">
        <div className="text-xs text-[#64748B]">{label}</div>
        <div className="text-sm font-medium text-[#172B4D] mt-0.5">{value}</div>
      </div>
    </div>
  )
}

export function RequestDetailPage() {
  const { requestId: id } = useParams<{ requestId: string }>()
  const { user } = useAuth()
  const qc = useQueryClient()

  const { data: request, isLoading, error, refetch } = useQuery({
    queryKey: ['request', id],
    queryFn: () => api.getRequest(id!),
    enabled: !!id,
  })

  const { data: deliveries } = useQuery({
    queryKey: ['deliveries', { requestId: id }],
    queryFn: () => api.getDeliveries({ requestId: id }),
    enabled: !!id,
  })

  const { mutate: cancel, isPending } = useMutation({
    mutationFn: () => api.cancelRequest(id!),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['request', id] }),
  })

  if (isLoading) return <LoadingState rows={5} />
  if (error || !request) return <ErrorState onRetry={refetch} message="Request not found." />

  const remaining = request.requestedQuantity - request.allocatedQuantity
  const pctAllocated = Math.round((request.allocatedQuantity / request.requestedQuantity) * 100)
  const pctDelivered = Math.round((request.deliveredQuantity / request.requestedQuantity) * 100)

  const canCancel = (user?.role === 'shelter' || user?.role === 'admin') && request.status === 'OPEN'

  return (
    <div className="space-y-6 max-w-3xl">
      <Link to="/requests">
        <Button variant="ghost" size="sm">
          <ArrowLeft size={15} /> Back to Requests
        </Button>
      </Link>

      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h2 className="text-xl font-bold text-[#172B4D]">{request.shelterName}</h2>
          <p className="text-sm text-[#64748B] mt-0.5">{request.requestedQuantity} {request.category} · {request.city} · Due {request.requiredBy}</p>
        </div>
        <div className="flex items-center gap-2">
          {urgencyBadge(request.urgency)}
          {statusBadge(request.status)}
        </div>
      </div>

      {/* Fulfillment progress */}
      <Card>
        <CardHeader><CardTitle>Fulfillment Progress</CardTitle></CardHeader>
        <CardContent>
          <div className="grid grid-cols-3 gap-4 mb-4">
            {[
              { label: 'Requested', value: request.requestedQuantity, color: 'bg-slate-400' },
              { label: 'Allocated', value: request.allocatedQuantity, pct: pctAllocated, color: 'bg-amber-500' },
              { label: 'Delivered', value: request.deliveredQuantity, pct: pctDelivered, color: 'bg-green-500' },
            ].map(item => (
              <div key={item.label} className="text-center p-3 bg-slate-50 rounded-lg">
                <div className="text-2xl font-bold text-[#172B4D]">{item.value}</div>
                <div className="text-xs text-[#64748B] mt-0.5">{item.label}</div>
                {'pct' in item && (
                  <>
                    <div className="mt-2 h-1.5 bg-slate-200 rounded-full overflow-hidden">
                      <div className={`h-full ${item.color} rounded-full`} style={{ width: `${item.pct}%` }} />
                    </div>
                    <div className="text-xs text-[#64748B] mt-1">{item.pct}%</div>
                  </>
                )}
              </div>
            ))}
          </div>
          {remaining > 0 && (
            <p className="text-sm text-center text-amber-700 bg-amber-50 rounded-lg py-2">
              {remaining} items still needed
            </p>
          )}
        </CardContent>
      </Card>

      {/* Details */}
      <div className="grid md:grid-cols-2 gap-6">
        <Card>
          <CardHeader><CardTitle>Request Details</CardTitle></CardHeader>
          <CardContent>
            <InfoRow label="Shelter" value={request.shelterName ?? request.shelterId} icon={Package} />
            <InfoRow label="Category" value={request.category} icon={Package} />
            <InfoRow label="Urgency" value={request.urgency} />
            <InfoRow label="Required By" value={request.requiredBy} />
            {request.notes && <InfoRow label="Notes" value={request.notes} />}
            <InfoRow label="Created" value={new Date(request.createdAt).toLocaleDateString('en-IN')} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Delivery Location</CardTitle></CardHeader>
          <CardContent>
            <InfoRow label="City" value={request.city} icon={MapPin} />
            <InfoRow label="Delivery Address" value={request.deliveryAddress} icon={MapPin} />
            <InfoRow label="Contact Name" value={request.contactName} icon={User} />
            <InfoRow label="Contact Phone" value={request.contactPhone} icon={Phone} />
          </CardContent>
        </Card>
      </div>

      {/* Linked deliveries */}
      {deliveries && deliveries.length > 0 && (
        <Card>
          <CardHeader><CardTitle>Linked Deliveries</CardTitle></CardHeader>
          <div className="divide-y divide-slate-50">
            {deliveries.map(d => (
              <div key={d.deliveryId} className="flex items-center justify-between px-6 py-3">
                <div>
                  <span className="font-mono text-xs text-[#64748B]">#{d.deliveryId.slice(-6).toUpperCase()}</span>
                  <span className="ml-3 text-sm text-[#172B4D]">{d.quantity} items</span>
                  {d.volunteerName && <span className="ml-2 text-xs text-[#64748B]">· {d.volunteerName}</span>}
                </div>
                <div className="flex items-center gap-3">
                  {statusBadge(d.status)}
                  <Link to={`/deliveries/${d.deliveryId}`} className="text-xs text-[#F59E42] hover:underline">View</Link>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Cancel */}
      {canCancel && (
        <div className="flex justify-end">
          <Button variant="danger" loading={isPending} onClick={() => cancel()}>
            Cancel Request
          </Button>
        </div>
      )}
    </div>
  )
}
