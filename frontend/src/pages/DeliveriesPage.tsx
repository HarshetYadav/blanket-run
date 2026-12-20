import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertCircle, MapPin, Package, Search, Truck } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import * as api from '../api/demoApi'
import { urgencyBadge, statusBadge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Card, CardContent } from '../components/ui/Card'
import { ConcurrencyDemo } from '../components/ui/ConcurrencyDemo'
import { EmptyState, ErrorState, LoadingState } from '../components/ui/EmptyState'
import { Input, Select } from '../components/ui/Input'
import { KpiCard } from '../components/ui/KpiCard'
import { Modal } from '../components/ui/Modal'
import { useAuth } from '../context/AuthContext'
import type { Delivery, DeliveryStatus } from '../types'

const STATUS_ORDER: DeliveryStatus[] = ['AVAILABLE', 'ASSIGNED', 'PICKED_UP', 'IN_TRANSIT', 'DELIVERED', 'CONFIRMED', 'CANCELLED']

const NEXT_ACTION: Partial<Record<DeliveryStatus, { label: string; next: DeliveryStatus; roles: string[] }>> = {
  AVAILABLE: { label: 'Claim Task', next: 'ASSIGNED', roles: ['volunteer'] },
  ASSIGNED: { label: 'Confirm Pickup', next: 'PICKED_UP', roles: ['volunteer'] },
  PICKED_UP: { label: 'Start Transit', next: 'IN_TRANSIT', roles: ['volunteer'] },
  IN_TRANSIT: { label: 'Mark Delivered', next: 'DELIVERED', roles: ['volunteer'] },
  DELIVERED: { label: 'Confirm Receipt', next: 'CONFIRMED', roles: ['shelter', 'admin'] },
}

export function DeliveriesPage() {
  const { user } = useAuth()
  const qc = useQueryClient()
  const [confirmDelivery, setConfirmDelivery] = useState<{ delivery: Delivery; action: typeof NEXT_ACTION[keyof typeof NEXT_ACTION] } | null>(null)
  const [errorMsg, setErrorMsg] = useState('')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')

  const filters = user?.role === 'volunteer' ? {} : user?.role === 'shelter' ? {} : {}

  const { data: deliveries, isLoading, error, refetch } = useQuery({
    queryKey: ['deliveries', filters],
    queryFn: () => api.getDeliveries(filters),
  })

  const { mutate: performAction, isPending } = useMutation({
    mutationFn: async ({ delivery, action }: { delivery: Delivery; action: typeof NEXT_ACTION[keyof typeof NEXT_ACTION] }) => {
      if (action!.next === 'ASSIGNED') {
        return api.claimDelivery(delivery.deliveryId, user!.userId, user!.name)
      }
      return api.updateDeliveryStatus(delivery.deliveryId, action!.next, user!.userId, user!.name, user!.role)
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['deliveries'] })
      qc.invalidateQueries({ queryKey: ['dashboard-kpis'] })
      qc.invalidateQueries({ queryKey: ['activity'] })
      setConfirmDelivery(null)
      setErrorMsg('')
    },
    onError: (err: Error & { code?: string }) => {
      setConfirmDelivery(null)
      setErrorMsg(err.code === 'ALREADY_CLAIMED' ? 'This task was just claimed by another volunteer. Please refresh and try another.' : err.message)
    },
  })

  const filtered = (deliveries ?? []).filter(d => {
    const matchSearch = !search || d.donationOrgName.toLowerCase().includes(search.toLowerCase()) || d.shelterName.toLowerCase().includes(search.toLowerCase()) || d.pickupCity.toLowerCase().includes(search.toLowerCase())
    const matchStatus = !statusFilter || d.status === statusFilter
    // For volunteer, show available + their own
    if (user?.role === 'volunteer') {
      return (d.status === 'AVAILABLE' || d.volunteerId === user.userId) && matchSearch && matchStatus
    }
    return matchSearch && matchStatus
  })

  const availableCount = (deliveries ?? []).filter(d => d.status === 'AVAILABLE').length
  const activeCount = (deliveries ?? []).filter(d => ['ASSIGNED', 'PICKED_UP', 'IN_TRANSIT'].includes(d.status)).length
  const deliveredCount = (deliveries ?? []).filter(d => d.status === 'DELIVERED').length
  const confirmedCount = (deliveries ?? []).filter(d => d.status === 'CONFIRMED').length

  if (isLoading) return <LoadingState rows={6} />
  if (error) return <ErrorState onRetry={refetch} />

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#172B4D]">Delivery Board</h2>
        <p className="text-sm text-[#64748B] mt-0.5">Track and manage the movement of winter supplies.</p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <KpiCard title="Available" value={availableCount} icon={Truck} iconColor="text-blue-500" iconBg="bg-blue-50" />
        <KpiCard title="In Progress" value={activeCount} icon={Truck} iconColor="text-amber-500" iconBg="bg-amber-50" />
        <KpiCard title="Delivered" value={deliveredCount} icon={Package} iconColor="text-green-500" iconBg="bg-green-50" />
        <KpiCard title="Confirmed" value={confirmedCount} icon={Package} iconColor="text-purple-500" iconBg="bg-purple-50" />
      </div>

      {errorMsg && (
        <div className="flex items-center gap-3 p-4 rounded-xl bg-red-50 border border-red-200 text-red-700">
          <AlertCircle size={18} className="flex-shrink-0" />
          <span className="text-sm">{errorMsg}</span>
          <button onClick={() => setErrorMsg('')} className="ml-auto text-red-500 hover:text-red-700 text-xs underline">Dismiss</button>
        </div>
      )}

      {/* Filters */}
      <Card>
        <CardContent className="py-3">
          <div className="flex flex-wrap gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <Input placeholder="Search organization, city..." className="pl-9" value={search} onChange={e => setSearch(e.target.value)} />
            </div>
            <Select className="w-44" value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
              <option value="">All Status</option>
              {STATUS_ORDER.map(s => <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>)}
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Concurrency demo — visible to admin and volunteer */}
      {(user?.role === 'admin' || user?.role === 'volunteer') && (
        <ConcurrencyDemo
          availableDeliveryId={
            (deliveries ?? []).find(d => d.status === 'AVAILABLE')?.deliveryId ?? null
          }
          onRaceComplete={() => {
            qc.invalidateQueries({ queryKey: ['deliveries'] })
            qc.invalidateQueries({ queryKey: ['dashboard-kpis'] })
          }}
        />
      )}

      {/* Delivery cards */}
      {filtered.length === 0 ? (
        <Card>
          <EmptyState icon={Truck} title={user?.role === 'volunteer' ? 'No available tasks' : 'No deliveries found'} description={user?.role === 'volunteer' ? 'Check back soon — new tasks are added when allocations are approved.' : 'Try adjusting your filters.'} />
        </Card>
      ) : (
        <div className="space-y-3">
          {filtered.map(d => {
            const action = NEXT_ACTION[d.status]
            const canAct = action && action.roles.includes(user?.role ?? '') &&
              (d.status === 'AVAILABLE' || d.volunteerId === user?.userId || ['shelter', 'admin'].includes(user?.role ?? ''))

            return (
              <div key={d.deliveryId} className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
                <div className="flex flex-col sm:flex-row sm:items-start gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-2">
                      <span className="font-mono text-xs text-[#64748B]">#{d.deliveryId.slice(-6).toUpperCase()}</span>
                      {urgencyBadge(d.urgency)}
                      {statusBadge(d.status)}
                      <span className="text-sm font-medium text-[#172B4D]">{d.quantity} {d.category}</span>
                    </div>
                    <div className="flex flex-col sm:flex-row sm:items-center gap-2 text-sm text-[#64748B]">
                      <div className="flex items-center gap-1">
                        <MapPin size={13} className="text-blue-400" />
                        <span className="font-medium text-[#172B4D]">{d.donationOrgName}</span>
                        <span>({d.pickupCity})</span>
                      </div>
                      <span className="hidden sm:block text-slate-300">→</span>
                      <div className="flex items-center gap-1">
                        <MapPin size={13} className="text-orange-400" />
                        <span className="font-medium text-[#172B4D]">{d.shelterName}</span>
                        <span>({d.deliveryCity})</span>
                      </div>
                    </div>
                    {d.volunteerName && (
                      <div className="mt-1 text-xs text-[#64748B]">Volunteer: {d.volunteerName}</div>
                    )}
                  </div>
                  <div className="flex gap-2 flex-shrink-0">
                    <Link to={`/deliveries/${d.deliveryId}`}>
                      <Button variant="outline" size="sm">Details</Button>
                    </Link>
                    {canAct && action && (
                      <Button size="sm" onClick={() => setConfirmDelivery({ delivery: d, action })}>
                        {action.label}
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Confirmation modal */}
      <Modal open={!!confirmDelivery} onClose={() => setConfirmDelivery(null)} title="Confirm Action" size="sm">
        {confirmDelivery && (
          <div className="space-y-4">
            <p className="text-sm text-[#172B4D]">
              Are you sure you want to <strong>{confirmDelivery.action?.label}</strong> for delivery{' '}
              <span className="font-mono">#{confirmDelivery.delivery.deliveryId.slice(-6).toUpperCase()}</span>?
            </p>
            <div className="p-3 bg-slate-50 rounded-lg text-sm text-[#64748B]">
              {confirmDelivery.delivery.quantity} {confirmDelivery.delivery.category} from {confirmDelivery.delivery.donationOrgName} → {confirmDelivery.delivery.shelterName}
            </div>
            {confirmDelivery.action?.next === 'ASSIGNED' && (
              <p className="text-xs text-[#64748B] bg-amber-50 border border-amber-200 rounded-lg p-3">
                Claiming uses a conditional write to prevent two volunteers from taking the same task. If another volunteer claims it at the same time, only one will succeed.
              </p>
            )}
            <div className="flex gap-3 justify-end">
              <Button variant="outline" onClick={() => setConfirmDelivery(null)}>Cancel</Button>
              <Button loading={isPending} onClick={() => performAction(confirmDelivery)}>{confirmDelivery.action?.label}</Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
