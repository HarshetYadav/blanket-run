import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  MapPin,
  Phone,
  User,
} from 'lucide-react'
import { Link, useParams, useNavigate } from 'react-router-dom'
import * as api from '../api/demoApi'
import { urgencyBadge, statusBadge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card'
import { ErrorState, LoadingState } from '../components/ui/EmptyState'
import { useAuth } from '../context/AuthContext'

export function RequestDetailPage() {
  const { requestId } = useParams<{ requestId: string }>()
  const { user } = useAuth()
  const qc = useQueryClient()
  const navigate = useNavigate()

  const { data: request, isLoading, error, refetch } = useQuery({
    queryKey: ['request', requestId],
    queryFn: () => api.getRequest(requestId!),
    enabled: !!requestId,
  })

  const { data: deliveries } = useQuery({
    queryKey: ['deliveries', { requestId }],
    queryFn: () => api.getDeliveries({ requestId }),
    enabled: !!requestId,
  })

  const { mutate: cancelRequest, isPending: cancelling } = useMutation({
    mutationFn: () => api.cancelRequest(requestId!),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['requests'] })
      qc.invalidateQueries({ queryKey: ['request', requestId] })
      qc.invalidateQueries({ queryKey: ['dashboard-kpis'] })
      navigate('/requests')
    },
  })

  if (isLoading) return <LoadingState rows={4} />
  if (error || !request) return <ErrorState onRetry={refetch} />

  const remaining = request.requestedQuantity - request.allocatedQuantity
  const pct = Math.round((request.allocatedQuantity / request.requestedQuantity) * 100)
  const canCancel = request.status === 'OPEN' && (user?.role === 'shelter' || user?.role === 'admin')

  return (
    <div className="space-y-6">
      {/* Back + header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link to="/requests">
            <Button variant="outline" size="sm">
              <ArrowLeft size={15} /> Back
            </Button>
          </Link>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-xl font-bold text-[#172B4D]">{request.shelterName}</h2>
              {urgencyBadge(request.urgency)}
              {statusBadge(request.status)}
            </div>
            <p className="text-xs text-[#64748B] mt-0.5 font-mono">{request.requestId}</p>
          </div>
        </div>
        {canCancel && (
          <Button variant="danger" size="sm" loading={cancelling} onClick={() => cancelRequest()}>
            Cancel Request
          </Button>
        )}
      </div>

      <div className="grid md:grid-cols-3 gap-6">
        {/* Main details */}
        <div className="md:col-span-2 space-y-6">
          <Card>
            <CardHeader><CardTitle>Request Details</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="text-xs text-[#64748B] mb-1">Category</div>
                  <div className="font-semibold text-[#172B4D]">{request.category}</div>
                </div>
                <div>
                  <div className="text-xs text-[#64748B] mb-1">Quantity Requested</div>
                  <div className="font-semibold text-[#172B4D]">{request.requestedQuantity.toLocaleString()}</div>
                </div>
                <div>
                  <div className="text-xs text-[#64748B] mb-1">Urgency</div>
                  <div>{urgencyBadge(request.urgency)}</div>
                </div>
                <div>
                  <div className="text-xs text-[#64748B] mb-1">Status</div>
                  <div>{statusBadge(request.status)}</div>
                </div>
              </div>

              {/* Progress bar */}
              <div>
                <div className="flex justify-between text-xs text-[#64748B] mb-1">
                  <span>Allocation progress</span>
                  <span>{pct}%</span>
                </div>
                <div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden">
                  <div
                    className="h-full bg-[#F59E42] rounded-full transition-all"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <div className="flex justify-between text-xs text-[#64748B] mt-1">
                  <span>{request.allocatedQuantity} allocated</span>
                  <span>{remaining > 0 ? `${remaining} still needed` : '✓ Fully allocated'}</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 pt-2 border-t border-slate-100">
                <div>
                  <div className="text-xs text-[#64748B] mb-1">Delivered</div>
                  <div className="font-semibold text-green-600">{request.deliveredQuantity.toLocaleString()}</div>
                </div>
                <div>
                  <div className="text-xs text-[#64748B] mb-1">Remaining</div>
                  <div className="font-semibold text-[#172B4D]">{Math.max(0, remaining).toLocaleString()}</div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Deliveries for this request */}
          <Card>
            <CardHeader><CardTitle>Linked Deliveries</CardTitle></CardHeader>
            <CardContent className="p-0">
              {!deliveries || deliveries.length === 0 ? (
                <div className="px-6 py-8 text-center text-sm text-[#64748B]">
                  No deliveries yet. A delivery is created when an admin approves an allocation.
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {deliveries.map(d => (
                    <div key={d.deliveryId} className="flex items-center justify-between px-6 py-3">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-xs text-[#64748B]">#{d.deliveryId.slice(-6).toUpperCase()}</span>
                          {statusBadge(d.status)}
                          <span className="text-sm text-[#172B4D]">{d.quantity} {d.category}</span>
                        </div>
                        {d.volunteerName && (
                          <div className="text-xs text-[#64748B] mt-0.5">Volunteer: {d.volunteerName}</div>
                        )}
                      </div>
                      <Link to={`/deliveries/${d.deliveryId}`}>
                        <Button variant="outline" size="sm">View</Button>
                      </Link>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Sidebar */}
        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle>Location</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-start gap-2">
                <MapPin size={15} className="text-[#F59E42] mt-0.5 flex-shrink-0" />
                <div>
                  <div className="text-xs text-[#64748B]">City</div>
                  <div className="text-sm font-medium text-[#172B4D]">{request.city}</div>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <MapPin size={15} className="text-slate-400 mt-0.5 flex-shrink-0" />
                <div>
                  <div className="text-xs text-[#64748B]">Delivery Address</div>
                  <div className="text-sm text-[#172B4D]">{request.deliveryAddress}</div>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Contact</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center gap-2">
                <User size={15} className="text-slate-400 flex-shrink-0" />
                <div className="text-sm text-[#172B4D]">{request.contactName}</div>
              </div>
              <div className="flex items-center gap-2">
                <Phone size={15} className="text-slate-400 flex-shrink-0" />
                <div className="text-sm text-[#172B4D]">{request.contactPhone}</div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Timeline</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center gap-2">
                <Calendar size={15} className="text-[#F59E42] flex-shrink-0" />
                <div>
                  <div className="text-xs text-[#64748B]">Required By</div>
                  <div className="text-sm font-medium text-[#172B4D]">{request.requiredBy}</div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Clock size={15} className="text-slate-400 flex-shrink-0" />
                <div>
                  <div className="text-xs text-[#64748B]">Created</div>
                  <div className="text-sm text-[#172B4D]">{new Date(request.createdAt).toLocaleDateString()}</div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 size={15} className="text-slate-400 flex-shrink-0" />
                <div>
                  <div className="text-xs text-[#64748B]">Last Updated</div>
                  <div className="text-sm text-[#172B4D]">{new Date(request.updatedAt).toLocaleDateString()}</div>
                </div>
              </div>
            </CardContent>
          </Card>

          {request.notes && (
            <Card>
              <CardHeader><CardTitle>Notes</CardTitle></CardHeader>
              <CardContent>
                <p className="text-sm text-[#64748B] leading-relaxed">{request.notes}</p>
              </CardContent>
            </Card>
          )}

          {/* Concurrency note for admins */}
          {user?.role === 'admin' && request.status === 'OPEN' && (
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-700 flex items-start gap-2">
              <AlertCircle size={14} className="mt-0.5 flex-shrink-0" />
              <span>Allocations use DynamoDB transactions. If two admins approve the same donation simultaneously, only one succeeds — the other gets a 409 conflict.</span>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
