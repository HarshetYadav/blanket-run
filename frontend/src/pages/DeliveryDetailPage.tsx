import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  MapPin,
  Package,
  Truck,
  User,
} from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import * as api from '../api/demoApi'
import { urgencyBadge, statusBadge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card'
import { ErrorState, LoadingState } from '../components/ui/EmptyState'
import { Modal } from '../components/ui/Modal'
import { useAuth } from '../context/AuthContext'
import type { Delivery, DeliveryStatus } from '../types'
import { useState } from 'react'

const STATUS_STEPS: DeliveryStatus[] = ['AVAILABLE', 'ASSIGNED', 'PICKED_UP', 'IN_TRANSIT', 'DELIVERED', 'CONFIRMED']

const NEXT_ACTION: Partial<Record<DeliveryStatus, { label: string; next: DeliveryStatus; roles: string[] }>> = {
  AVAILABLE: { label: 'Claim Task', next: 'ASSIGNED', roles: ['volunteer'] },
  ASSIGNED: { label: 'Confirm Pickup', next: 'PICKED_UP', roles: ['volunteer'] },
  PICKED_UP: { label: 'Start Transit', next: 'IN_TRANSIT', roles: ['volunteer'] },
  IN_TRANSIT: { label: 'Mark Delivered', next: 'DELIVERED', roles: ['volunteer'] },
  DELIVERED: { label: 'Confirm Receipt', next: 'CONFIRMED', roles: ['shelter', 'admin'] },
}

const STATUS_LABEL: Record<DeliveryStatus, string> = {
  AVAILABLE: 'Available',
  ASSIGNED: 'Assigned',
  PICKED_UP: 'Picked Up',
  IN_TRANSIT: 'In Transit',
  DELIVERED: 'Delivered',
  CONFIRMED: 'Confirmed',
  CANCELLED: 'Cancelled',
}

export function DeliveryDetailPage() {
  const { deliveryId } = useParams<{ deliveryId: string }>()
  const { user } = useAuth()
  const qc = useQueryClient()
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')

  const { data: delivery, isLoading, error, refetch } = useQuery({
    queryKey: ['delivery', deliveryId],
    queryFn: () => api.getDelivery(deliveryId!),
    enabled: !!deliveryId,
  })

  const { mutate: performAction, isPending } = useMutation({
    mutationFn: async (d: Delivery) => {
      const action = NEXT_ACTION[d.status]
      if (!action) throw new Error('No action available')
      if (action.next === 'ASSIGNED') {
        return api.claimDelivery(d.deliveryId, user!.userId, user!.name)
      }
      return api.updateDeliveryStatus(d.deliveryId, action.next, user!.userId, user!.name, user!.role)
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['delivery', deliveryId] })
      qc.invalidateQueries({ queryKey: ['deliveries'] })
      qc.invalidateQueries({ queryKey: ['dashboard-kpis'] })
      qc.invalidateQueries({ queryKey: ['activity'] })
      setConfirmOpen(false)
      setErrorMsg('')
    },
    onError: (err: Error & { code?: string }) => {
      setConfirmOpen(false)
      setErrorMsg(
        err.code === 'ALREADY_CLAIMED'
          ? 'This task was just claimed by another volunteer. Refresh to see the updated status.'
          : err.message
      )
    },
  })

  if (isLoading) return <LoadingState rows={4} />
  if (error || !delivery) return <ErrorState onRetry={refetch} />

  const action = NEXT_ACTION[delivery.status]
  const canAct = action &&
    action.roles.includes(user?.role ?? '') &&
    (delivery.status === 'AVAILABLE' || delivery.volunteerId === user?.userId || ['shelter', 'admin'].includes(user?.role ?? ''))

  const currentStepIdx = STATUS_STEPS.indexOf(delivery.status)

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link to="/deliveries">
            <Button variant="outline" size="sm">
              <ArrowLeft size={15} /> Back
            </Button>
          </Link>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-xl font-bold text-[#172B4D]">
                Delivery #{delivery.deliveryId.slice(-6).toUpperCase()}
              </h2>
              {urgencyBadge(delivery.urgency)}
              {statusBadge(delivery.status)}
            </div>
            <p className="text-xs text-[#64748B] mt-0.5">{delivery.quantity} {delivery.category}</p>
          </div>
        </div>
        {canAct && action && (
          <Button onClick={() => setConfirmOpen(true)}>
            {action.label}
          </Button>
        )}
      </div>

      {errorMsg && (
        <div className="flex items-center gap-3 p-4 rounded-xl bg-red-50 border border-red-200 text-red-700">
          <AlertCircle size={18} className="flex-shrink-0" />
          <span className="text-sm">{errorMsg}</span>
          <button onClick={() => setErrorMsg('')} className="ml-auto text-red-500 hover:text-red-700 text-xs underline">Dismiss</button>
        </div>
      )}

      {/* Progress stepper */}
      <Card>
        <CardHeader><CardTitle>Delivery Progress</CardTitle></CardHeader>
        <CardContent>
          <div className="flex items-center justify-between gap-1 overflow-x-auto pb-1">
            {STATUS_STEPS.map((step, i) => {
              const done = i < currentStepIdx
              const active = i === currentStepIdx
              return (
                <div key={step} className="flex items-center gap-1 flex-shrink-0">
                  <div className="flex flex-col items-center gap-1">
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold border-2 transition-all ${
                      done ? 'bg-[#F59E42] border-[#F59E42] text-white' :
                      active ? 'bg-[#142B45] border-[#142B45] text-white' :
                      'bg-white border-slate-200 text-slate-400'
                    }`}>
                      {done ? <CheckCircle2 size={14} /> : i + 1}
                    </div>
                    <span className={`text-xs whitespace-nowrap ${active ? 'font-semibold text-[#142B45]' : done ? 'text-[#F59E42]' : 'text-slate-400'}`}>
                      {STATUS_LABEL[step]}
                    </span>
                  </div>
                  {i < STATUS_STEPS.length - 1 && (
                    <div className={`h-0.5 w-6 sm:w-10 mx-1 mb-5 transition-all ${i < currentStepIdx ? 'bg-[#F59E42]' : 'bg-slate-200'}`} />
                  )}
                </div>
              )
            })}
          </div>
        </CardContent>
      </Card>

      <div className="grid md:grid-cols-3 gap-6">
        {/* Main */}
        <div className="md:col-span-2 space-y-6">
          <Card>
            <CardHeader><CardTitle>Route</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-col sm:flex-row gap-4">
                <div className="flex-1 p-4 bg-blue-50 rounded-xl border border-blue-100">
                  <div className="flex items-center gap-2 mb-2">
                    <MapPin size={15} className="text-blue-500" />
                    <span className="text-xs font-semibold text-blue-700 uppercase tracking-wide">Pickup</span>
                  </div>
                  <div className="font-semibold text-[#172B4D]">{delivery.donationOrgName}</div>
                  <div className="text-sm text-[#64748B] mt-1">{delivery.pickupAddress}</div>
                  <div className="text-xs text-blue-600 mt-1">{delivery.pickupCity}</div>
                </div>
                <div className="hidden sm:flex items-center">
                  <Truck size={20} className="text-[#F59E42]" />
                </div>
                <div className="flex-1 p-4 bg-orange-50 rounded-xl border border-orange-100">
                  <div className="flex items-center gap-2 mb-2">
                    <MapPin size={15} className="text-orange-500" />
                    <span className="text-xs font-semibold text-orange-700 uppercase tracking-wide">Delivery</span>
                  </div>
                  <div className="font-semibold text-[#172B4D]">{delivery.shelterName}</div>
                  <div className="text-sm text-[#64748B] mt-1">{delivery.deliveryAddress}</div>
                  <div className="text-xs text-orange-600 mt-1">{delivery.deliveryCity}</div>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Cargo</CardTitle></CardHeader>
            <CardContent>
              <div className="flex items-center gap-4 p-4 bg-slate-50 rounded-xl">
                <Package size={28} className="text-[#F59E42]" />
                <div>
                  <div className="text-2xl font-bold text-[#142B45]">{delivery.quantity.toLocaleString()}</div>
                  <div className="text-sm text-[#64748B]">{delivery.category}</div>
                </div>
                <div className="ml-auto">{urgencyBadge(delivery.urgency)}</div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Sidebar */}
        <div className="space-y-4">
          {delivery.volunteerName && (
            <Card>
              <CardHeader><CardTitle>Volunteer</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                <div className="flex items-center gap-2">
                  <User size={15} className="text-slate-400" />
                  <span className="text-sm font-medium text-[#172B4D]">{delivery.volunteerName}</span>
                </div>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader><CardTitle>Related</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              <Link to={`/requests/${delivery.requestId}`} className="flex items-center justify-between p-2 rounded-lg hover:bg-slate-50 transition-colors group">
                <span className="text-sm text-[#64748B]">View Request</span>
                <span className="text-xs text-[#F59E42] group-hover:underline font-mono">#{delivery.requestId.slice(-6).toUpperCase()}</span>
              </Link>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Timeline</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center gap-2">
                <Clock size={15} className="text-slate-400 flex-shrink-0" />
                <div>
                  <div className="text-xs text-[#64748B]">Created</div>
                  <div className="text-sm text-[#172B4D]">{new Date(delivery.createdAt).toLocaleDateString()}</div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 size={15} className="text-slate-400 flex-shrink-0" />
                <div>
                  <div className="text-xs text-[#64748B]">Last Updated</div>
                  <div className="text-sm text-[#172B4D]">{new Date(delivery.updatedAt).toLocaleDateString()}</div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Concurrency note */}
          {delivery.status === 'AVAILABLE' && user?.role === 'volunteer' && (
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-700 flex items-start gap-2">
              <AlertCircle size={14} className="mt-0.5 flex-shrink-0" />
              <span>Claiming uses a conditional write (version check). If two volunteers click simultaneously, only one succeeds.</span>
            </div>
          )}
        </div>
      </div>

      {/* Confirm action modal */}
      <Modal open={confirmOpen} onClose={() => setConfirmOpen(false)} title="Confirm Action" size="sm">
        {action && (
          <div className="space-y-4">
            <p className="text-sm text-[#172B4D]">
              Are you sure you want to <strong>{action.label}</strong> for this delivery?
            </p>
            <div className="p-3 bg-slate-50 rounded-lg text-sm text-[#64748B]">
              {delivery.quantity} {delivery.category} · {delivery.donationOrgName} → {delivery.shelterName}
            </div>
            {action.next === 'ASSIGNED' && (
              <p className="text-xs text-[#64748B] bg-amber-50 border border-amber-200 rounded-lg p-3">
                Only one volunteer can claim this task. The claim uses a DynamoDB conditional write to prevent double-assignment.
              </p>
            )}
            <div className="flex gap-3 justify-end">
              <Button variant="outline" onClick={() => setConfirmOpen(false)}>Cancel</Button>
              <Button loading={isPending} onClick={() => performAction(delivery)}>{action.label}</Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
