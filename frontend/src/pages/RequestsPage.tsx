import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { FileText, Plus, Search } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import * as api from '../api/demoApi'
import { urgencyBadge, statusBadge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Card, CardContent } from '../components/ui/Card'
import { EmptyState, ErrorState, LoadingState } from '../components/ui/EmptyState'
import { Input, Select, Label, FieldError, Textarea } from '../components/ui/Input'
import { KpiCard } from '../components/ui/KpiCard'
import { Modal } from '../components/ui/Modal'
import { useAuth } from '../context/AuthContext'
import { DEMO_ORGANIZATIONS } from '../data/demoData'
import type { ItemCategory, Urgency } from '../types'

const CATEGORIES: ItemCategory[] = ['Blankets', 'Jackets', 'Sweaters', 'Winter Clothing', 'Socks', 'Sleeping Bags', 'Other']
const URGENCIES: Urgency[] = ['Critical', 'High', 'Medium', 'Low']

const requestSchema = z.object({
  shelterId: z.string().min(1, 'Organization required'),
  category: z.enum(['Blankets', 'Jackets', 'Sweaters', 'Winter Clothing', 'Socks', 'Sleeping Bags', 'Other']),
  requestedQuantity: z.preprocess(v => Number(v), z.number().int().positive('Must be a positive number')),
  urgency: z.enum(['Critical', 'High', 'Medium', 'Low']),
  requiredBy: z.string().min(1, 'Required by date needed'),
  city: z.string().min(2, 'City required'),
  deliveryAddress: z.string().min(5, 'Address required'),
  contactName: z.string().min(2, 'Contact name required'),
  contactPhone: z.string().regex(/^\d{10}$/, 'Enter a 10-digit phone number'),
  notes: z.string().optional(),
})
type RequestForm = z.infer<typeof requestSchema>

const URGENCY_COLORS: Record<string, string> = { Critical: 'border-l-red-500', High: 'border-l-orange-400', Medium: 'border-l-yellow-400', Low: 'border-l-green-400' }

export function RequestsPage() {
  const { user } = useAuth()
  const qc = useQueryClient()
  const [modalOpen, setModalOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [urgencyFilter, setUrgencyFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('')

  const filters = user?.role === 'shelter' ? { shelterId: user.organizationId } : {}
  const { data: requests, isLoading, error, refetch } = useQuery({
    queryKey: ['requests', filters],
    queryFn: () => api.getRequests(filters),
  })

  const { mutate: createRequest, isPending } = useMutation({
    mutationFn: api.createRequest,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['requests'] })
      qc.invalidateQueries({ queryKey: ['dashboard-kpis'] })
      setModalOpen(false)
      reset()
    },
  })

  const { mutate: cancelRequest } = useMutation({
    mutationFn: api.cancelRequest,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['requests'] }),
  })

  const { register, handleSubmit, reset, formState: { errors } } = useForm<RequestForm>({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolver: zodResolver(requestSchema) as any,
    defaultValues: {
      shelterId: user?.role === 'shelter' ? user.organizationId : '',
      urgency: 'Medium',
    },
  })

  const shelterOrgs = DEMO_ORGANIZATIONS.filter(o => o.type === 'shelter')

  const filtered = (requests ?? []).filter(r => {
    const matchSearch = !search || r.shelterName?.toLowerCase().includes(search.toLowerCase()) || r.category.toLowerCase().includes(search.toLowerCase()) || r.city.toLowerCase().includes(search.toLowerCase())
    const matchUrgency = !urgencyFilter || r.urgency === urgencyFilter
    const matchStatus = !statusFilter || r.status === statusFilter
    const matchCat = !categoryFilter || r.category === categoryFilter
    return matchSearch && matchUrgency && matchStatus && matchCat
  })

  const openCount = (requests ?? []).filter(r => r.status === 'OPEN').length
  const partialCount = (requests ?? []).filter(r => r.status === 'PARTIAL').length
  const criticalCount = (requests ?? []).filter(r => ['OPEN', 'PARTIAL'].includes(r.status) && r.urgency === 'Critical').length
  const fulfilledCount = (requests ?? []).filter(r => r.status === 'FULFILLED').length

  if (isLoading) return <LoadingState rows={6} />
  if (error) return <ErrorState onRetry={refetch} />

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#172B4D]">Shelter Requests</h2>
          <p className="text-sm text-[#64748B] mt-0.5">Supply requests from shelters across the relief network.</p>
        </div>
        {(user?.role === 'admin' || user?.role === 'shelter') && (
          <Button onClick={() => setModalOpen(true)}>
            <Plus size={16} /> Create Request
          </Button>
        )}
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <KpiCard title="Open" value={openCount} icon={FileText} iconColor="text-blue-500" iconBg="bg-blue-50" />
        <KpiCard title="Partial" value={partialCount} icon={FileText} iconColor="text-amber-500" iconBg="bg-amber-50" />
        <KpiCard title="Critical" value={criticalCount} icon={FileText} iconColor="text-red-500" iconBg="bg-red-50" />
        <KpiCard title="Fulfilled" value={fulfilledCount} icon={FileText} iconColor="text-green-500" iconBg="bg-green-50" />
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="py-3">
          <div className="flex flex-wrap gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <Input placeholder="Search shelter, category, city..." className="pl-9" value={search} onChange={e => setSearch(e.target.value)} />
            </div>
            <Select className="w-36" value={urgencyFilter} onChange={e => setUrgencyFilter(e.target.value)}>
              <option value="">All Urgency</option>
              {URGENCIES.map(u => <option key={u} value={u}>{u}</option>)}
            </Select>
            <Select className="w-36" value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
              <option value="">All Status</option>
              {['OPEN', 'PARTIAL', 'FULFILLED', 'CANCELLED'].map(s => <option key={s} value={s}>{s}</option>)}
            </Select>
            <Select className="w-44" value={categoryFilter} onChange={e => setCategoryFilter(e.target.value)}>
              <option value="">All Categories</option>
              {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Request cards */}
      {filtered.length === 0 ? (
        <Card>
          <EmptyState icon={FileText} title="No requests found" description="Try adjusting your filters or create a new request." action={user?.role === 'shelter' ? { label: 'Create Request', onClick: () => setModalOpen(true) } : undefined} />
        </Card>
      ) : (
        <div className="space-y-3">
          {filtered.map(r => {
            const remaining = r.requestedQuantity - r.allocatedQuantity
            const pct = Math.round((r.allocatedQuantity / r.requestedQuantity) * 100)
            return (
              <div key={r.requestId} className={`bg-white rounded-xl border border-slate-200 shadow-sm border-l-4 ${URGENCY_COLORS[r.urgency] ?? 'border-l-slate-200'} p-5`}>
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <span className="font-semibold text-[#172B4D]">{r.shelterName}</span>
                      {urgencyBadge(r.urgency)}
                      {statusBadge(r.status)}
                    </div>
                    <div className="text-sm text-[#64748B]">
                      {r.requestedQuantity} {r.category} · {r.city} · Due {r.requiredBy}
                    </div>
                    <div className="mt-3 flex items-center gap-3">
                      <div className="flex-1 bg-slate-100 rounded-full h-2 overflow-hidden">
                        <div className="h-full bg-[#F59E42] rounded-full transition-all" style={{ width: `${pct}%` }} />
                      </div>
                      <span className="text-xs text-[#64748B] flex-shrink-0">{pct}% allocated</span>
                    </div>
                    <div className="mt-1 text-xs text-[#64748B]">
                      {r.allocatedQuantity} allocated · {remaining > 0 ? `${remaining} still needed` : 'fully allocated'}
                    </div>
                  </div>
                  <div className="flex gap-2 flex-shrink-0">
                    <Link to={`/requests/${r.requestId}`}>
                      <Button variant="outline" size="sm">View Details</Button>
                    </Link>
                    {user?.role === 'shelter' && r.status === 'OPEN' && (
                      <Button variant="danger" size="sm" onClick={() => cancelRequest(r.requestId)}>Cancel</Button>
                    )}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Create Request Modal */}
      <Modal open={modalOpen} onClose={() => { setModalOpen(false); reset() }} title="Create Supply Request" size="lg">
        <form onSubmit={handleSubmit(d => createRequest(d as unknown as RequestForm))} className="space-y-4">
          <div className="grid md:grid-cols-2 gap-4">
            {user?.role === 'admin' && (
              <div>
                <Label htmlFor="shelterId" required>Shelter</Label>
                <Select id="shelterId" {...register('shelterId')}>
                  <option value="">Select shelter</option>
                  {shelterOrgs.map(o => <option key={o.organizationId} value={o.organizationId}>{o.name}</option>)}
                </Select>
                <FieldError message={errors.shelterId?.message} />
              </div>
            )}
            <div>
              <Label htmlFor="category" required>Item Category</Label>
              <Select id="category" {...register('category')}>
                <option value="">Select category</option>
                {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
              </Select>
              <FieldError message={errors.category?.message} />
            </div>
            <div>
              <Label htmlFor="requestedQuantity" required>Quantity Required</Label>
              <Input id="requestedQuantity" type="number" min={1} placeholder="e.g. 50" {...register('requestedQuantity')} />
              <FieldError message={errors.requestedQuantity?.message} />
            </div>
            <div>
              <Label htmlFor="urgency" required>Urgency</Label>
              <Select id="urgency" {...register('urgency')}>
                {URGENCIES.map(u => <option key={u} value={u}>{u}</option>)}
              </Select>
              <FieldError message={errors.urgency?.message} />
            </div>
            <div>
              <Label htmlFor="requiredBy" required>Required By</Label>
              <Input id="requiredBy" type="date" {...register('requiredBy')} />
              <FieldError message={errors.requiredBy?.message} />
            </div>
            <div>
              <Label htmlFor="city" required>City</Label>
              <Input id="city" placeholder="e.g. Warangal" {...register('city')} />
              <FieldError message={errors.city?.message} />
            </div>
            <div className="md:col-span-2">
              <Label htmlFor="deliveryAddress" required>Delivery Address</Label>
              <Input id="deliveryAddress" placeholder="Full delivery address" {...register('deliveryAddress')} />
              <FieldError message={errors.deliveryAddress?.message} />
            </div>
            <div>
              <Label htmlFor="contactName" required>Contact Name</Label>
              <Input id="contactName" placeholder="Contact person" {...register('contactName')} />
              <FieldError message={errors.contactName?.message} />
            </div>
            <div>
              <Label htmlFor="contactPhone" required>Contact Phone</Label>
              <Input id="contactPhone" placeholder="10-digit number" {...register('contactPhone')} />
              <FieldError message={errors.contactPhone?.message} />
            </div>
            <div className="md:col-span-2">
              <Label htmlFor="notes">Notes</Label>
              <Textarea id="notes" rows={2} placeholder="Describe the urgency or any special requirements" {...register('notes')} />
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="outline" onClick={() => { setModalOpen(false); reset() }}>Cancel</Button>
            <Button type="submit" loading={isPending}>Create Request</Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
