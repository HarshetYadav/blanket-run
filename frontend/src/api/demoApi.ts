/**
 * Demo API — serves seeded data with simulated latency.
 * Uses the same response shapes as the real REST API.
 * Business logic (matching score, status transitions) runs here too.
 */

import {
  DEMO_ACTIVITY,
  DEMO_ALLOCATIONS,
  DEMO_DELIVERIES,
  DEMO_DONATIONS,
  DEMO_IMPACT,
  DEMO_MATCHES,
  DEMO_ORGANIZATIONS,
  DEMO_REQUESTS,
  DEMO_USERS,
} from '../data/demoData'
import type {
  Allocation,
  Delivery,
  DeliveryStatus,
  Donation,
  DashboardKPIs,
  ImpactMetrics,
  Match,
  Organization,
  Request,
  User,
  UserRole,
} from '../types'

// Mutable in-memory state (clone originals so mutations don't affect seed data)
let donations: Donation[] = JSON.parse(JSON.stringify(DEMO_DONATIONS))
let requests: Request[] = JSON.parse(JSON.stringify(DEMO_REQUESTS))
let deliveries: Delivery[] = JSON.parse(JSON.stringify(DEMO_DELIVERIES))
let allocations: Allocation[] = JSON.parse(JSON.stringify(DEMO_ALLOCATIONS))
let activity = [...DEMO_ACTIVITY]

const delay = (ms = 300) => new Promise(res => setTimeout(res, ms))

function now() { return new Date().toISOString() }

// ─── Users ────────────────────────────────────────────────────────────────────

export async function getMe(userId: string): Promise<User> {
  await delay()
  return DEMO_USERS.find(u => u.userId === userId) ?? DEMO_USERS[0]
}

// ─── Organizations ────────────────────────────────────────────────────────────

export async function getOrganizations(type?: string): Promise<Organization[]> {
  await delay()
  return type ? DEMO_ORGANIZATIONS.filter(o => o.type === type) : [...DEMO_ORGANIZATIONS]
}

export async function getOrganization(id: string): Promise<Organization | undefined> {
  await delay()
  return DEMO_ORGANIZATIONS.find(o => o.organizationId === id)
}

// ─── Donations ────────────────────────────────────────────────────────────────

export async function getDonations(filters?: { orgId?: string; category?: string; status?: string; city?: string }): Promise<Donation[]> {
  await delay()
  let list = [...donations]
  if (filters?.orgId) list = list.filter(d => d.organizationId === filters.orgId)
  if (filters?.category) list = list.filter(d => d.category === filters.category)
  if (filters?.status) list = list.filter(d => d.status === filters.status)
  if (filters?.city) list = list.filter(d => d.city === filters.city)
  return list.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

export async function getDonation(id: string): Promise<Donation | undefined> {
  await delay()
  return donations.find(d => d.donationId === id)
}

export async function createDonation(data: Omit<Donation, 'donationId' | 'availableQuantity' | 'reservedQuantity' | 'deliveredQuantity' | 'status' | 'createdAt' | 'updatedAt' | 'version'>): Promise<Donation> {
  await delay(500)
  const org = DEMO_ORGANIZATIONS.find(o => o.organizationId === data.organizationId)
  const donation: Donation = {
    ...data,
    donationId: `don-${Date.now()}`,
    organizationName: org?.name,
    availableQuantity: data.totalQuantity,
    reservedQuantity: 0,
    deliveredQuantity: 0,
    status: 'ACTIVE',
    createdAt: now(),
    updatedAt: now(),
    version: 1,
  }
  donations = [donation, ...donations]
  activity = [{
    activityId: `act-${Date.now()}`,
    actorId: data.organizationId,
    actorRole: 'donation_center' as UserRole,
    eventType: 'DONATION_CREATED',
    entityType: 'donation',
    entityId: donation.donationId,
    description: `${org?.name} added ${donation.totalQuantity} ${donation.category} to inventory`,
    timestamp: now(),
  }, ...activity]
  return donation
}

// ─── Requests ────────────────────────────────────────────────────────────────

export async function getRequests(filters?: { shelterId?: string; urgency?: string; status?: string; category?: string }): Promise<Request[]> {
  await delay()
  let list = [...requests]
  if (filters?.shelterId) list = list.filter(r => r.shelterId === filters.shelterId)
  if (filters?.urgency) list = list.filter(r => r.urgency === filters.urgency)
  if (filters?.status) list = list.filter(r => r.status === filters.status)
  if (filters?.category) list = list.filter(r => r.category === filters.category)
  return list.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

export async function getRequest(id: string): Promise<Request | undefined> {
  await delay()
  return requests.find(r => r.requestId === id)
}

export async function createRequest(data: Omit<Request, 'requestId' | 'allocatedQuantity' | 'deliveredQuantity' | 'status' | 'createdAt' | 'updatedAt' | 'version'>): Promise<Request> {
  await delay(500)
  const shelter = DEMO_ORGANIZATIONS.find(o => o.organizationId === data.shelterId)
  const req: Request = {
    ...data,
    requestId: `req-${Date.now()}`,
    shelterName: shelter?.name,
    allocatedQuantity: 0,
    deliveredQuantity: 0,
    status: 'OPEN',
    createdAt: now(),
    updatedAt: now(),
    version: 1,
  }
  requests = [req, ...requests]
  activity = [{
    activityId: `act-${Date.now()}`,
    actorId: data.shelterId,
    actorRole: 'shelter' as UserRole,
    eventType: 'REQUEST_CREATED',
    entityType: 'request',
    entityId: req.requestId,
    description: `${shelter?.name} created a ${req.urgency} request for ${req.requestedQuantity} ${req.category}`,
    timestamp: now(),
  }, ...activity]
  return req
}

export async function cancelRequest(requestId: string): Promise<{ success: boolean }> {
  await delay(400)
  const req = requests.find(r => r.requestId === requestId)
  if (!req) throw new Error('Request not found')
  const hasActiveDelivery = deliveries.some(d => d.requestId === requestId && ['ASSIGNED', 'PICKED_UP', 'IN_TRANSIT'].includes(d.status))
  if (hasActiveDelivery) throw new Error('Cannot cancel: active delivery in progress')
  requests = requests.map(r => r.requestId === requestId ? { ...r, status: 'CANCELLED', updatedAt: now() } : r)
  return { success: true }
}

// ─── Matching ─────────────────────────────────────────────────────────────────

export async function getMatches(): Promise<Match[]> {
  await delay(600)
  return [...DEMO_MATCHES]
}

export async function previewMatch(donationId: string, requestId: string): Promise<Match | undefined> {
  await delay(400)
  return DEMO_MATCHES.find(m => m.donation.donationId === donationId && m.request.requestId === requestId)
}

export async function approveAllocation(matchId: string, quantity: number, actorId: string): Promise<{ allocationId: string; deliveryId: string }> {
  await delay(800)
  const match = DEMO_MATCHES.find(m => m.matchId === matchId)
  if (!match) throw new Error('Match not found')
  const donation = donations.find(d => d.donationId === match.donation.donationId)
  if (!donation || donation.availableQuantity < quantity) {
    const err = new Error('Insufficient inventory') as Error & { code: string }
    err.code = 'INSUFFICIENT_INVENTORY'
    throw err
  }
  const request = requests.find(r => r.requestId === match.request.requestId)
  if (!request) throw new Error('Request not found')
  const remaining = request.requestedQuantity - request.allocatedQuantity
  if (quantity > remaining) {
    const err = new Error('Exceeds remaining quantity') as Error & { code: string }
    err.code = 'EXCEEDS_REMAINING'
    throw err
  }

  // Atomically update (simulated)
  const allocationId = `alloc-${Date.now()}`
  const deliveryId = `del-${Date.now()}`

  donations = donations.map(d => d.donationId === donation.donationId ? {
    ...d, availableQuantity: d.availableQuantity - quantity, reservedQuantity: d.reservedQuantity + quantity, updatedAt: now(), version: d.version + 1
  } : d)

  requests = requests.map(r => r.requestId === request.requestId ? {
    ...r,
    allocatedQuantity: r.allocatedQuantity + quantity,
    status: (r.allocatedQuantity + quantity >= r.requestedQuantity ? 'FULFILLED' : r.allocatedQuantity + quantity > 0 ? 'PARTIAL' : 'OPEN') as Request['status'],
    updatedAt: now(), version: r.version + 1
  } : r)

  allocations = [...allocations, {
    allocationId, donationId: donation.donationId, requestId: request.requestId,
    quantity, status: 'RESERVED', idempotencyKey: matchId,
    createdAt: now(), updatedAt: now(),
  }]

  deliveries = [...deliveries, {
    deliveryId, allocationId, donationId: donation.donationId, requestId: request.requestId,
    quantity, status: 'AVAILABLE',
    pickupAddress: donation.pickupAddress, pickupCity: donation.city,
    deliveryAddress: request.deliveryAddress, deliveryCity: request.city,
    donationOrgName: donation.organizationName ?? '',
    shelterName: request.shelterName ?? '',
    urgency: request.urgency, category: request.category,
    createdAt: now(), updatedAt: now(), version: 1,
  }]

  activity = [{
    activityId: `act-${Date.now()}`,
    actorId, actorRole: 'admin',
    eventType: 'ALLOCATION_APPROVED',
    entityType: 'allocation', entityId: allocationId,
    description: `Admin approved allocation of ${quantity} ${donation.category} from ${donation.organizationName} to ${request.shelterName}`,
    timestamp: now(),
  }, ...activity]

  return { allocationId, deliveryId }
}

// ─── Deliveries ───────────────────────────────────────────────────────────────

export async function getDeliveries(filters?: { status?: string; volunteerId?: string; requestId?: string }): Promise<Delivery[]> {
  await delay()
  let list = [...deliveries]
  if (filters?.status) list = list.filter(d => d.status === filters.status)
  if (filters?.volunteerId) list = list.filter(d => d.volunteerId === filters.volunteerId)
  if (filters?.requestId) list = list.filter(d => d.requestId === filters.requestId)
  return list.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

export async function getDelivery(id: string): Promise<Delivery | undefined> {
  await delay()
  return deliveries.find(d => d.deliveryId === id)
}

type TransitionResult = { success: boolean; delivery: Delivery }

function validateTransition(current: DeliveryStatus, next: DeliveryStatus) {
  const allowed: Partial<Record<DeliveryStatus, DeliveryStatus[]>> = {
    AVAILABLE: ['ASSIGNED'],
    ASSIGNED: ['PICKED_UP'],
    PICKED_UP: ['IN_TRANSIT'],
    IN_TRANSIT: ['DELIVERED'],
    DELIVERED: ['CONFIRMED'],
  }
  if (!allowed[current]?.includes(next)) {
    throw new Error(`Invalid transition: ${current} → ${next}`)
  }
}

export async function claimDelivery(deliveryId: string, volunteerId: string, volunteerName: string): Promise<TransitionResult> {
  await delay(500)
  const delivery = deliveries.find(d => d.deliveryId === deliveryId)
  if (!delivery) throw new Error('Delivery not found')
  if (delivery.status !== 'AVAILABLE') {
    const err = new Error('Delivery already claimed') as Error & { code: string }
    err.code = 'ALREADY_CLAIMED'
    throw err
  }
  validateTransition(delivery.status, 'ASSIGNED')
  const updated = { ...delivery, status: 'ASSIGNED' as DeliveryStatus, volunteerId, volunteerName, updatedAt: now(), version: delivery.version + 1 }
  deliveries = deliveries.map(d => d.deliveryId === deliveryId ? updated : d)
  activity = [{
    activityId: `act-${Date.now()}`,
    actorId: volunteerId, actorName: volunteerName, actorRole: 'volunteer',
    eventType: 'TASK_CLAIMED',
    entityType: 'delivery', entityId: deliveryId,
    description: `${volunteerName} claimed delivery task for ${delivery.quantity} ${delivery.category} to ${delivery.shelterName}`,
    timestamp: now(),
  }, ...activity]
  return { success: true, delivery: updated }
}

export async function updateDeliveryStatus(deliveryId: string, status: DeliveryStatus, actorId: string, actorName: string, actorRole: UserRole): Promise<TransitionResult> {
  await delay(500)
  const delivery = deliveries.find(d => d.deliveryId === deliveryId)
  if (!delivery) throw new Error('Delivery not found')
  validateTransition(delivery.status, status)

  const updated = { ...delivery, status, updatedAt: now(), version: delivery.version + 1 }
  deliveries = deliveries.map(d => d.deliveryId === deliveryId ? updated : d)

  const eventTypes: Partial<Record<DeliveryStatus, string>> = {
    PICKED_UP: 'PICKUP_CONFIRMED',
    IN_TRANSIT: 'IN_TRANSIT',
    DELIVERED: 'DELIVERED',
    CONFIRMED: 'DELIVERY_CONFIRMED',
  }
  const descriptions: Partial<Record<DeliveryStatus, string>> = {
    PICKED_UP: `${actorName} confirmed pickup of ${delivery.quantity} ${delivery.category} from ${delivery.donationOrgName}`,
    IN_TRANSIT: `${actorName} marked delivery in transit to ${delivery.shelterName}`,
    DELIVERED: `${actorName} marked ${delivery.quantity} ${delivery.category} as delivered to ${delivery.shelterName}`,
    CONFIRMED: `Delivery of ${delivery.quantity} ${delivery.category} to ${delivery.shelterName} confirmed`,
  }

  if (status === 'CONFIRMED') {
    // Update request delivered quantity
    requests = requests.map(r => r.requestId === delivery.requestId ? {
      ...r,
      deliveredQuantity: r.deliveredQuantity + delivery.quantity,
      status: (r.deliveredQuantity + delivery.quantity >= r.requestedQuantity ? 'FULFILLED' : r.status) as Request['status'],
      updatedAt: now(), version: r.version + 1,
    } : r)
    // Update donation delivered quantity
    donations = donations.map(d => d.donationId === delivery.donationId ? {
      ...d,
      reservedQuantity: Math.max(0, d.reservedQuantity - delivery.quantity),
      deliveredQuantity: d.deliveredQuantity + delivery.quantity,
      status: (d.reservedQuantity - delivery.quantity <= 0 && d.availableQuantity === 0 ? 'DEPLETED' : d.status) as Donation['status'],
      updatedAt: now(), version: d.version + 1,
    } : d)
    // Update allocation
    allocations = allocations.map(a => a.allocationId === delivery.allocationId ? { ...a, status: 'DELIVERED', updatedAt: now() } : a)
  }

  activity = [{
    activityId: `act-${Date.now()}`,
    actorId, actorName, actorRole,
    eventType: eventTypes[status] ?? status,
    entityType: 'delivery', entityId: deliveryId,
    description: descriptions[status] ?? `Delivery status updated to ${status}`,
    timestamp: now(),
  }, ...activity]

  return { success: true, delivery: updated }
}

// ─── Dashboard / Analytics ────────────────────────────────────────────────────

export async function getDashboardKPIs(): Promise<DashboardKPIs> {
  await delay(400)
  const availableInventory = donations.reduce((sum, d) => sum + d.availableQuantity, 0)
  const openRequests = requests.filter(r => ['OPEN', 'PARTIAL'].includes(r.status)).length
  const urgentRequests = requests.filter(r => ['OPEN', 'PARTIAL'].includes(r.status) && ['Critical', 'High'].includes(r.urgency)).length
  const activeDeliveries = deliveries.filter(d => ['ASSIGNED', 'PICKED_UP', 'IN_TRANSIT'].includes(d.status)).length
  const completedDeliveries = deliveries.filter(d => ['DELIVERED', 'CONFIRMED'].includes(d.status)).length
  const totalItemsDelivered = deliveries.filter(d => d.status === 'CONFIRMED').reduce((sum, d) => sum + d.quantity, 0)
  return { availableInventory, openRequests, urgentRequests, activeDeliveries, completedDeliveries, totalItemsDelivered }
}

export async function getImpactMetrics(): Promise<ImpactMetrics> {
  await delay(400)
  return { ...DEMO_IMPACT }
}

export async function getActivity(limit = 20): Promise<typeof activity> {
  await delay()
  return activity.slice(0, limit)
}

// ─── Reset ────────────────────────────────────────────────────────────────────

export function resetDemoData() {
  donations = JSON.parse(JSON.stringify(DEMO_DONATIONS))
  requests = JSON.parse(JSON.stringify(DEMO_REQUESTS))
  deliveries = JSON.parse(JSON.stringify(DEMO_DELIVERIES))
  allocations = JSON.parse(JSON.stringify(DEMO_ALLOCATIONS))
  activity = [...DEMO_ACTIVITY]
}
