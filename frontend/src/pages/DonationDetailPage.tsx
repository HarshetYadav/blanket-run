import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, Building2, MapPin, Package, Phone, User } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import * as api from '../api/demoApi'
import { statusBadge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card'
import { ErrorState, LoadingState } from '../components/ui/EmptyState'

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

export function DonationDetailPage() {
  const { id } = useParams<{ id: string }>()

  const { data: donation, isLoading, error, refetch } = useQuery({
    queryKey: ['donation', id],
    queryFn: () => api.getDonation(id!),
    enabled: !!id,
  })

  if (isLoading) return <LoadingState rows={5} />
  if (error || !donation) return <ErrorState onRetry={refetch} message="Donation not found." />

  const pctAvailable = Math.round((donation.availableQuantity / donation.totalQuantity) * 100)
  const pctReserved = Math.round((donation.reservedQuantity / donation.totalQuantity) * 100)
  const pctDelivered = Math.round((donation.deliveredQuantity / donation.totalQuantity) * 100)

  return (
    <div className="space-y-6 max-w-3xl">
      {/* Back */}
      <Link to="/inventory">
        <Button variant="ghost" size="sm">
          <ArrowLeft size={15} /> Back to Inventory
        </Button>
      </Link>

      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h2 className="text-xl font-bold text-[#172B4D]">{donation.itemName}</h2>
          <p className="text-sm text-[#64748B] mt-0.5">{donation.category} · {donation.city} · {donation.condition}</p>
        </div>
        {statusBadge(donation.status)}
      </div>

      {/* Quantity breakdown */}
      <Card>
        <CardHeader><CardTitle>Inventory Status</CardTitle></CardHeader>
        <CardContent>
          <div className="grid grid-cols-3 gap-4 mb-4">
            {[
              { label: 'Available', value: donation.availableQuantity, pct: pctAvailable, color: 'bg-green-500' },
              { label: 'Reserved', value: donation.reservedQuantity, pct: pctReserved, color: 'bg-amber-500' },
              { label: 'Delivered', value: donation.deliveredQuantity, pct: pctDelivered, color: 'bg-blue-500' },
            ].map(item => (
              <div key={item.label} className="text-center p-3 bg-slate-50 rounded-lg">
                <div className="text-2xl font-bold text-[#172B4D]">{item.value}</div>
                <div className="text-xs text-[#64748B] mt-0.5">{item.label}</div>
                <div className="mt-2 h-1.5 bg-slate-200 rounded-full overflow-hidden">
                  <div className={`h-full ${item.color} rounded-full`} style={{ width: `${item.pct}%` }} />
                </div>
                <div className="text-xs text-[#64748B] mt-1">{item.pct}% of {donation.totalQuantity}</div>
              </div>
            ))}
          </div>
          <p className="text-xs text-[#64748B] text-center">
            Total: {donation.totalQuantity} · Available + Reserved + Delivered = {donation.availableQuantity + donation.reservedQuantity + donation.deliveredQuantity}
          </p>
        </CardContent>
      </Card>

      {/* Details */}
      <div className="grid md:grid-cols-2 gap-6">
        <Card>
          <CardHeader><CardTitle>Donation Details</CardTitle></CardHeader>
          <CardContent>
            <InfoRow label="Organization" value={donation.organizationName ?? donation.organizationId} icon={Building2} />
            <InfoRow label="Item Name" value={donation.itemName} icon={Package} />
            <InfoRow label="Category" value={donation.category} icon={Package} />
            <InfoRow label="Condition" value={donation.condition} />
            {donation.notes && <InfoRow label="Notes" value={donation.notes} />}
            <InfoRow label="Created" value={new Date(donation.createdAt).toLocaleDateString('en-IN')} />
            <InfoRow label="Last Updated" value={new Date(donation.updatedAt).toLocaleDateString('en-IN')} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Pickup &amp; Contact</CardTitle></CardHeader>
          <CardContent>
            <InfoRow label="City" value={donation.city} icon={MapPin} />
            <InfoRow label="Pickup Address" value={donation.pickupAddress} icon={MapPin} />
            <InfoRow label="Contact Name" value={donation.contactName} icon={User} />
            <InfoRow label="Contact Phone" value={donation.contactPhone} icon={Phone} />
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
