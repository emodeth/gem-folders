export type AccessLevel = "free" | "trial" | "pro" | "yearly" | "lifetime"

// Values stored in user_access.access_status. "premium" is a legacy value
// treated as "pro".
export type StoredAccessStatus = AccessLevel | "premium"

export interface UserAccess {
  user_id: string
  polar_subscription_id: string | null
  polar_order_id: string | null
  access_status: StoredAccessStatus
  current_period_end: string | null
  trial_used_at?: string | null
  created_at: string
  updated_at: string
}

export interface SubscriptionPlan {
  id: string
  name: string
  price: number
  period: "monthly" | "yearly" | "lifetime"
  checkoutUrl: string
  isPopular?: boolean
}

const IS_SANDBOX = process.env.PLASMO_PUBLIC_POLAR_ENV === "sandbox"

const PRODUCTION_LINKS = {
  lifetime:
    "https://buy.polar.sh/polar_cl_H115ooWkDDgvnGbWQSytEjgOeAqixbMDnClBe30JuQF",
  monthly:
    "https://buy.polar.sh/polar_cl_UPTOuohBCRsHX2OC494F99Xy3xSCcYYi132hf4W6Ctr"
} as const

const SANDBOX_LINKS = {
  lifetime:
    "https://sandbox-api.polar.sh/v1/checkout-links/polar_cl_xuJnctKAEpuRBmvd2uKvUHtFxhDFJn3pK33Rc3dI3oL/redirect",
  monthly:
    "https://sandbox-api.polar.sh/v1/checkout-links/polar_cl_tJYcMY977Do9fi9vf1Eq7V6r734cZqFiZsym94Bqwrz/redirect"
} as const

export const POLAR_CHECKOUT_LINKS = IS_SANDBOX
  ? SANDBOX_LINKS
  : PRODUCTION_LINKS

export const SUBSCRIPTION_PLANS: SubscriptionPlan[] = [
  {
    id: "lifetime",
    name: "Lifetime",
    price: 29.99,
    period: "lifetime",
    checkoutUrl: POLAR_CHECKOUT_LINKS.lifetime
  },
  {
    id: "monthly",
    name: "Monthly",
    price: 3.99,
    period: "monthly",
    checkoutUrl: POLAR_CHECKOUT_LINKS.monthly
  }
]

/**
 * Adds the signed-in user to a Polar checkout URL. `reference_id` is copied
 * by Polar into the order/subscription metadata, which the webhook uses to
 * link the purchase even if the buyer enters a different email.
 */
export function buildCheckoutUrl(
  baseUrl: string,
  user: { id?: string | null; email?: string | null } | null | undefined,
  discountCode?: string | null
): string {
  const url = new URL(baseUrl)
  if (user?.id) url.searchParams.set("reference_id", user.id)
  if (user?.email) url.searchParams.set("customer_email", user.email)
  const code = discountCode?.trim()
  if (code) url.searchParams.set("discount_code", code)
  return url.toString()
}

type AccessRow = Pick<UserAccess, "access_status" | "current_period_end"> | null | undefined

const isUnexpired = (periodEnd: string | null | undefined, now: Date) =>
  !!periodEnd && new Date(periodEnd).getTime() > now.getTime()

/** Paid access only (lifetime, or an unexpired monthly/yearly subscription). A trial is not paid. */
export function hasPaidAccess(access: AccessRow, now: Date = new Date()): boolean {
  if (!access) return false
  if (access.access_status === "lifetime") return true
  return (
    (access.access_status === "pro" ||
      access.access_status === "yearly" ||
      access.access_status === "premium") &&
    isUnexpired(access.current_period_end, now)
  )
}

/** Any Pro access, including an unexpired trial. */
export function hasActiveAccess(access: AccessRow, now: Date = new Date()): boolean {
  if (!access) return false
  if (access.access_status === "lifetime") return true
  return isUnexpired(access.current_period_end, now)
}

/** Resolves the effective access level. Expired trials/subscriptions are "free". */
export function resolveAccessLevel(access: AccessRow, now: Date = new Date()): AccessLevel {
  if (!access) return "free"
  if (access.access_status === "lifetime") return "lifetime"
  if (isUnexpired(access.current_period_end, now)) {
    return access.access_status === "premium" ? "pro" : access.access_status
  }
  return "free"
}
