// ─── Enums ────────────────────────────────────────────────────────────────────

export type UserRole = 'admin' | 'donation_center' | 'shelter' | 'volunteer'

export type ItemCategory =
  | 'Blankets'
  | 'Jackets'
  | 'Sweaters'
  | 'Winter Clothing'
  | 'Socks'
  | 'Sleeping Bags'
  | 'Other'

export type DonationStatus = 'ACTIVE' | 'DEPLETED' | 'CANCELLED'
export type RequestStatus = 'OPEN' | 'PARTIAL' | 'FULFILLED' | 'CANCELLED'
export type AllocationStatus = 'RESERVED' | 'IN_TRANSIT' | 'DELIVERED' | 'CANCELLED'
export type DeliveryStatus =
  | 'AVAILABLE'
  | 'ASSIGNED'
  | 'PICKED_UP'
  | 'IN_TRANSIT'
  | 'DELIVERED'
  | 'CONFIRMED'
  | 'CANCELLED'
export type Urgency = 'Critical' | 'High' | 'Medium' | 'Low'
export type OrgType = 'donation_center' | 'shelter'

// ─── Entities ────────────────────────────────────────────────────────────────

export interface User {
  userId: string
  name: string
  email: string
  role: UserRole
  organizationId: string
  organizationName?: string
  createdAt: string
}

export interface Organization {
  organizationId: string
  name: string
  type: OrgType
  city: string
  address: string
  contactName: string
  contactPhone: string
  latitude?: number
  longitude?: number
  createdAt: string
}

export interface Donation {
  donationId: string
  organizationId: string
  organizationName?: string
  itemName: string
  category: ItemCategory
  totalQuantity: number
  availableQuantity: number
  reservedQuantity: number
  deliveredQuantity: number
  condition: string
  city: string
  pickupAddress: string
  contactName: string
  contactPhone: string
  notes?: string
  status: DonationStatus
  createdAt: string
  updatedAt: string
  version: number
}

export interface Request {
  requestId: string
  shelterId: string
  shelterName?: string
  category: ItemCategory
  requestedQuantity: number
  allocatedQuantity: number
  deliveredQuantity: number
  urgency: Urgency
  requiredBy: string
  city: string
  deliveryAddress: string
  contactName: string
  contactPhone: string
  notes?: string
  status: RequestStatus
  createdAt: string
  updatedAt: string
  version: number
}

export interface Allocation {
  allocationId: string
  donationId: string
  requestId: string
  quantity: number
  status: AllocationStatus
  idempotencyKey: string
  createdAt: string
  updatedAt: string
}

export interface Delivery {
  deliveryId: string
  allocationId: string
  donationId: string
  requestId: string
  volunteerId?: string
  volunteerName?: string
  quantity: number
  status: DeliveryStatus
  pickupAddress: string
  pickupCity: string
  deliveryAddress: string
  deliveryCity: string
  donationOrgName: string
  shelterName: string
  urgency: Urgency
  category: ItemCategory
  createdAt: string
  updatedAt: string
  version: number
}

export interface Activity {
  activityId: string
  actorId: string
  actorName?: string
  actorRole: UserRole
  eventType: string
  entityType: string
  entityId: string
  description: string
  timestamp: string
}

// ─── Matching ────────────────────────────────────────────────────────────────

export interface MatchReason {
  factor: string
  description: string
  score: number
}

export interface Match {
  matchId: string
  donation: Donation
  request: Request
  suggestedQuantity: number
  score: number
  reasons: MatchReason[]
}

// ─── Dashboard ───────────────────────────────────────────────────────────────

export interface DashboardKPIs {
  availableInventory: number
  openRequests: number
  urgentRequests: number
  activeDeliveries: number
  completedDeliveries: number
  totalItemsDelivered: number
}

export interface ImpactMetrics {
  totalItemsDelivered: number
  sheltersSupported: number
  donationCenters: number
  activeVolunteers: number
  completedDeliveries: number
  fulfillmentRate: number
  itemsByCategory: { category: string; count: number }[]
  deliveriesOverTime: { date: string; count: number }[]
  requestsByUrgency: { urgency: string; count: number }[]
  fulfillmentByShelter: { shelter: string; fulfilled: number; total: number }[]
}

// ─── API ─────────────────────────────────────────────────────────────────────

export interface ApiResponse<T> {
  success: boolean
  data: T
  message?: string
}

export interface ApiError {
  success: false
  error: {
    code: string
    message: string
  }
}

export interface PaginatedResponse<T> {
  items: T[]
  total: number
  nextToken?: string
}
