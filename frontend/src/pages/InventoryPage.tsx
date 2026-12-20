import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus, Package, Search, Filter, MapPin } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import * as api from '../api/demoApi'
import { statusBadge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Card, CardContent } from '../components/ui/Card'
import { EmptyState, ErrorState, LoadingState } from '../components/ui/EmptyState'
import { Input, Select, Label, FieldError, Textarea } from '../components/ui/Input'
import { KpiCard } from '../components/ui/KpiCard'
import { Modal } from '../components/ui/Modal'
import { useAuth } from '../context/AuthContext'
import { DEMO_ORGANIZATIONS } from '../data/demoData'
import type { ItemCategory } from '../types'

const CATEGORIES: ItemCategory[] = ['Blankets', 'Jackets', 'Sweaters', 'Winter Clothing', 'Socks', 'Sleeping Bags', 'Other']

function NearbyRequestsPanel({ cities }: { cities: string[] }) {
  const { data: allRequests } = useQuery({
    queryKey: ['requests', { status: 'OPEN' }],
    queryFn: () => api.getRequests({ status: 'OPEN' }),
  })

  const nearby = (allRequests ?? []).filter(r =>
    cities.some(c => c.toLowerCase() === r.city.toLowerCase())
  )

  if (nearby.length === 0) return null

  return (
    <Card>
      <CardContent className="py-4">
        <div className="flex items-center gap-2 mb-3">
          <MapPin size={16} className="text-[#F59E42]" />
          <span className="font-semibold text-[#172B4D] text-sm">Nearby Shelter Requests</span>
          <span className="text-xs text-[#64748B]">— open requests in the same cities as your donations</span>
        </div>
        <div className="space-y-2">
          {nearby.slice(0, 5).map(r => {
            const remaining = r.requestedQuantity - r.allocatedQuantity
            return (
              <div key={r.requestId} className="flex items-center justify-between gap-4 p-3 bg-orange-50 rounded-lg border border-orange-100">
                <div className="flex items-center gap-3 min-w-0">
                  <MapPin size={13} className="text-orange-400 flex-shrink-0" />
                  <div className="min-w-0">
                    <span className="font-medium text-[#172B4D] text-sm truncate block">{r.shelterName}</span>
                    <span className="text-xs text-[#64748B]">{r.city} · {r.category}</span>
                  </div>
                </div>
                <div className="flex items-center gap-3 flex-shrink-0">
                  <span className="text-sm font-semibold text-orange-600">{remaining} needed</span>
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                    r.urgency === 'Critical' ? 'bg-red-100 text-red-700' :
                    r.urgency === 'High' ? 'bg-orange-100 text-orange-700' :
                    'bg-yellow-100 text-yellow-700'
                  }`}>{r.urgency}</span>
                </div>
              </div>
            )
          })}
          {nearby.length > 5 && (
            <p className="text-xs text-[#64748B] px-1">+{nearby.length - 5} more requests in nearby cities</p>
          )}
        </div>
      </CardContent>
    </Card>
  )
}

const donationSchema = z.object({
  itemName: z.string().min(2, 'Item name required'),
  category: z.enum(['Blankets', 'Jackets', 'Sweaters', 'Winter Clothing', 'Socks', 'Sleeping Bags', 'Other']),
  totalQuantity: z.preprocess(v => Number(v), z.number().int().positive('Must be a positive number')),
  condition: z.string().min(1, 'Condition required'),
  organizationId: z.string().min(1, 'Organization required'),
  pickupAddress: z.string().min(5, 'Address required'),
  city: z.string().min(2, 'City required'),
  contactName: z.string().min(2, 'Contact name required'),
  contactPhone: z.string().regex(/^\d{10}$/, 'Enter a 10-digit phone number'),
  notes: z.string().optional(),
})
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type DonationForm = z.infer<typeof donationSchema>

export function InventoryPage() {
  const { user } = useAuth()
  const qc = useQueryClient()
  const [modalOpen, setModalOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')

  const { data: donations, isLoading, error, refetch } = useQuery({
    queryKey: ['donations', user?.role === 'donation_center' ? { orgId: user.organizationId } : {}],
    queryFn: () => api.getDonations(user?.role === 'donation_center' ? { orgId: user.organizationId } : {}),
  })

  const { mutate: createDonation, isPending } = useMutation({
    mutationFn: api.createDonation,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['donations'] })
      qc.invalidateQueries({ queryKey: ['dashboard-kpis'] })
      setModalOpen(false)
      reset()
    },
  })

  const { register, handleSubmit, reset, formState: { errors } } = useForm<DonationForm>({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolver: zodResolver(donationSchema) as any,
    defaultValues: {
      organizationId: user?.role === 'donation_center' ? user.organizationId : '',
    },
  })

  const donorOrgs = DEMO_ORGANIZATIONS.filter(o => o.type === 'donation_center')

  const filtered = (donations ?? []).filter(d => {
    const matchSearch = !search || d.itemName.toLowerCase().includes(search.toLowerCase()) || d.organizationName?.toLowerCase().includes(search.toLowerCase())
    const matchCat = !categoryFilter || d.category === categoryFilter
    const matchStatus = !statusFilter || d.status === statusFilter
    return matchSearch && matchCat && matchStatus
  })

  const totalItems = (donations ?? []).reduce((s, d) => s + d.totalQuantity, 0)
  const availItems = (donations ?? []).reduce((s, d) => s + d.availableQuantity, 0)
  const reservedItems = (donations ?? []).reduce((s, d) => s + d.reservedQuantity, 0)
  const deliveredItems = (donations ?? []).reduce((s, d) => s + d.deliveredQuantity, 0)

  if (isLoading) return <LoadingState rows={8} />
  if (error) return <ErrorState onRetry={refetch} />

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#172B4D]">Donation Inventory</h2>
          <p className="text-sm text-[#64748B] mt-0.5">Track and manage available winter supply donations.</p>
        </div>
        {(user?.role === 'admin' || user?.role === 'donation_center') && (
          <Button onClick={() => setModalOpen(true)}>
            <Plus size={16} /> Add Donation
          </Button>
        )}
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <KpiCard title="Total Items" value={totalItems.toLocaleString()} icon={Package} />
        <KpiCard title="Available" value={availItems.toLocaleString()} icon={Package} iconColor="text-green-500" iconBg="bg-green-50" />
        <KpiCard title="Reserved" value={reservedItems.toLocaleString()} icon={Package} iconColor="text-amber-500" iconBg="bg-amber-50" />
        <KpiCard title="Delivered" value={deliveredItems.toLocaleString()} icon={Package} iconColor="text-blue-500" iconBg="bg-blue-50" />
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="py-3">
          <div className="flex flex-wrap gap-3 items-center">
            <div className="relative flex-1 min-w-[200px]">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <Input placeholder="Search items or organizations..." className="pl-9" value={search} onChange={e => setSearch(e.target.value)} />
            </div>
            <Select className="w-48" value={categoryFilter} onChange={e => setCategoryFilter(e.target.value)}>
              <option value="">All Categories</option>
              {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
            </Select>
            <Select className="w-40" value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
              <option value="">All Status</option>
              <option value="ACTIVE">Active</option>
              <option value="DEPLETED">Depleted</option>
              <option value="CANCELLED">Cancelled</option>
            </Select>
            {(search || categoryFilter || statusFilter) && (
              <Button variant="ghost" size="sm" onClick={() => { setSearch(''); setCategoryFilter(''); setStatusFilter('') }}>
                <Filter size={14} /> Clear
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Table */}
      <Card>
        {filtered.length === 0 ? (
          <EmptyState
            icon={Package}
            title="No donations found"
            description={search || categoryFilter ? "Try adjusting your filters." : "No donations have been added yet."}
            action={user?.role !== 'shelter' && user?.role !== 'volunteer' ? { label: 'Add Donation', onClick: () => setModalOpen(true) } : undefined}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100">
                  {['Item', 'Category', 'Organization', 'Available', 'Reserved', 'Delivered', 'Total', 'Invariant', 'Status', ''].map(h => (
                    <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-[#64748B] uppercase tracking-wide whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {filtered.map(d => {
                  const sum = d.availableQuantity + d.reservedQuantity + d.deliveredQuantity
                  const invariantOk = sum === d.totalQuantity
                  return (
                    <tr key={d.donationId} className="hover:bg-slate-50 transition-colors">
                      <td className="px-4 py-3">
                        <div className="font-medium text-[#172B4D]">{d.itemName}</div>
                        <div className="text-xs text-[#64748B]">{d.city} · {d.condition}</div>
                      </td>
                      <td className="px-4 py-3 text-[#64748B]">{d.category}</td>
                      <td className="px-4 py-3 text-[#172B4D] max-w-[150px] truncate">{d.organizationName}</td>
                      <td className="px-4 py-3 font-semibold text-green-600">{d.availableQuantity}</td>
                      <td className="px-4 py-3 font-semibold text-amber-600">{d.reservedQuantity}</td>
                      <td className="px-4 py-3 font-semibold text-blue-600">{d.deliveredQuantity}</td>
                      <td className="px-4 py-3 text-[#64748B]">{d.totalQuantity}</td>
                      <td className="px-4 py-3">
                        <span title={invariantOk ? `${d.availableQuantity}+${d.reservedQuantity}+${d.deliveredQuantity} = ${d.totalQuantity}` : `Sum ${sum} ≠ Total ${d.totalQuantity}`}
                          className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full ${invariantOk ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-600'}`}>
                          {invariantOk ? '✓ balanced' : '✗ mismatch'}
                        </span>
                      </td>
                      <td className="px-4 py-3">{statusBadge(d.status)}</td>
                      <td className="px-4 py-3">
                        <Link to={`/inventory/${d.donationId}`} className="text-xs text-[#F59E42] hover:underline whitespace-nowrap">View →</Link>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            <div className="px-4 py-3 border-t border-slate-100 text-xs text-[#64748B]">
              Showing {filtered.length} of {donations?.length ?? 0} donations · <span className="font-medium text-[#172B4D]">Invariant:</span> Available + Reserved + Delivered = Total (verified per row)
            </div>
          </div>
        )}
      </Card>

      {/* Nearby Requests — shown to donation centres and admins */}
      {(user?.role === 'donation_center' || user?.role === 'admin') && (
        <NearbyRequestsPanel cities={[...new Set((donations ?? []).map(d => d.city))]} />
      )}

      {/* Add Donation Modal */}
      <Modal open={modalOpen} onClose={() => { setModalOpen(false); reset() }} title="Add Donation" size="lg">
        <form onSubmit={handleSubmit(d => createDonation(d as unknown as DonationForm))} className="space-y-4">
          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="itemName" required>Item Name</Label>
              <Input id="itemName" placeholder="e.g. Warm Blankets (Double)" {...register('itemName')} />
              <FieldError message={errors.itemName?.message} />
            </div>
            <div>
              <Label htmlFor="category" required>Category</Label>
              <Select id="category" {...register('category')}>
                <option value="">Select category</option>
                {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
              </Select>
              <FieldError message={errors.category?.message} />
            </div>
            <div>
              <Label htmlFor="totalQuantity" required>Quantity</Label>
              <Input id="totalQuantity" type="number" min={1} placeholder="e.g. 50" {...register('totalQuantity')} />
              <FieldError message={errors.totalQuantity?.message} />
            </div>
            <div>
              <Label htmlFor="condition" required>Condition</Label>
              <Select id="condition" {...register('condition')}>
                <option value="">Select condition</option>
                <option value="New">New</option>
                <option value="Good">Good</option>
                <option value="Used - Good">Used — Good</option>
                <option value="Used - Fair">Used — Fair</option>
              </Select>
              <FieldError message={errors.condition?.message} />
            </div>
            {user?.role === 'admin' && (
              <div>
                <Label htmlFor="organizationId" required>Donation Center</Label>
                <Select id="organizationId" {...register('organizationId')}>
                  <option value="">Select organization</option>
                  {donorOrgs.map(o => <option key={o.organizationId} value={o.organizationId}>{o.name}</option>)}
                </Select>
                <FieldError message={errors.organizationId?.message} />
              </div>
            )}
            <div>
              <Label htmlFor="city" required>City</Label>
              <Input id="city" placeholder="e.g. Warangal" {...register('city')} />
              <FieldError message={errors.city?.message} />
            </div>
            <div className="md:col-span-2">
              <Label htmlFor="pickupAddress" required>Pickup Address</Label>
              <Input id="pickupAddress" placeholder="Full pickup address" {...register('pickupAddress')} />
              <FieldError message={errors.pickupAddress?.message} />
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
              <Textarea id="notes" rows={2} placeholder="Optional notes about the donation" {...register('notes')} />
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="outline" onClick={() => { setModalOpen(false); reset() }}>Cancel</Button>
            <Button type="submit" loading={isPending}>Add Donation</Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
