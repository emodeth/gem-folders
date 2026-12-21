// Pure access-decision logic for the Polar webhook.
// Keep this module free of Deno-only imports so Jest can run it in Node.

export type AccessStatus =
  | "free"
  | "premium" // legacy value, treated like "pro"
  | "pro"
  | "yearly"
  | "lifetime"
  | "trial"

export interface UserAccessRow {
  access_status: AccessStatus | null
  polar_order_id: string | null
  polar_subscription_id: string | null
  current_period_end: string | null
  last_polar_event_at?: string | null
}

export interface AccessUpdate {
  access_status: AccessStatus
  polar_order_id?: string | null
  polar_subscription_id?: string | null
  current_period_end: string | null
  last_polar_event_at: string
}

export interface ProductConfig {
  lifetime: string[]
  yearly: string[]
  monthly: string[]
}

export interface PolarEvent {
  type: string
  timestamp?: string
  data: {
    id: string
    status?: string
    paid?: boolean
    product_id?: string | null
    product?: { id?: string; recurring_interval?: string | null } | null
    recurring_interval?: string | null
    current_period_end?: string | null
    modified_at?: string | null
    created_at?: string | null
  }
}

const ACTIVE_SUB_STATUSES = new Set(["active", "trialing"])
const SUB_GRANT_EVENTS = new Set([
  "subscription.created",
  "subscription.updated",
  "subscription.active",
  "subscription.canceled",
  "subscription.uncanceled"
])

export function eventTime(event: PolarEvent): string {
  return (
    event.timestamp ||
    event.data.modified_at ||
    event.data.created_at ||
    new Date(0).toISOString()
  )
}

function productIdOf(event: PolarEvent): string | undefined {
  return event.data.product_id || event.data.product?.id || undefined
}

function subscriptionLevel(
  event: PolarEvent,
  products: ProductConfig
): "pro" | "yearly" | null {
  const pid = productIdOf(event)
  if (pid && products.yearly.includes(pid)) return "yearly"
  if (pid && products.monthly.includes(pid)) return "pro"
  const interval =
    event.data.recurring_interval || event.data.product?.recurring_interval
  if (interval === "year") return "yearly"
  if (interval === "month") return "pro"
  return null
}

function isOlder(event: PolarEvent, current: UserAccessRow | null): boolean {
  if (!current?.last_polar_event_at) return false
  return (
    new Date(eventTime(event)).getTime() <
    new Date(current.last_polar_event_at).getTime()
  )
}

/**
 * Decide the new user_access state for a Polar webhook event.
 * Returns null when the event must not change anything.
 * Deterministic: the same event + same current row always gives the same result,
 * so redelivery is safe.
 */
export function resolveAccess(
  event: PolarEvent,
  current: UserAccessRow | null,
  products: ProductConfig
): AccessUpdate | null {
  const at = eventTime(event)
  const isLifetimeUser = current?.access_status === "lifetime"

  // One-time purchase. order.created is ignored: it can fire before payment.
  if (event.type === "order.paid") {
    const pid = productIdOf(event)
    if (!pid || !products.lifetime.includes(pid)) return null // subscription orders are handled by subscription events
    if (event.data.status && event.data.status !== "paid") return null
    if (isLifetimeUser && current?.polar_order_id === event.data.id) {
      return null // already applied
    }
    return {
      access_status: "lifetime",
      polar_order_id: event.data.id,
      current_period_end: null,
      last_polar_event_at: at
    }
  }

  if (!event.type.startsWith("subscription.")) return null

  // Lifetime is never changed by a subscription event.
  if (isLifetimeUser) return null

  // Out-of-order protection: ignore events older than the last applied one
  // for the same subscription.
  if (
    current?.polar_subscription_id === event.data.id &&
    isOlder(event, current)
  ) {
    return null
  }

  if (event.type === "subscription.revoked") {
    // Only revoke the subscription the row is tied to (never a trial or
    // another subscription).
    if (current?.polar_subscription_id !== event.data.id) return null
    if (current.access_status === "free") return null
    return {
      access_status: "free",
      polar_subscription_id: event.data.id,
      current_period_end: null,
      last_polar_event_at: at
    }
  }

  if (!SUB_GRANT_EVENTS.has(event.type)) return null
  if (!event.data.status || !ACTIVE_SUB_STATUSES.has(event.data.status)) {
    // past_due / incomplete / canceled-and-ended: leave the row as is;
    // current_period_end already limits access, and revoked removes it.
    return null
  }

  const level = subscriptionLevel(event, products)
  if (!level) return null

  // subscription.canceled = cancel at period end: keep access until
  // current_period_end, which is what the update below writes.
  return {
    access_status: level,
    polar_subscription_id: event.data.id,
    current_period_end: event.data.current_period_end ?? null,
    last_polar_event_at: at
  }
}
