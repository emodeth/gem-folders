import {
  resolveAccess,
  type PolarEvent,
  type ProductConfig,
  type UserAccessRow
} from "./resolveAccess"

const products: ProductConfig = {
  lifetime: ["prod_lifetime"],
  yearly: ["prod_yearly"],
  monthly: ["prod_monthly"]
}

const row = (r: Partial<UserAccessRow>): UserAccessRow => ({
  access_status: "free",
  polar_order_id: null,
  polar_subscription_id: null,
  current_period_end: null,
  last_polar_event_at: null,
  ...r
})

const order = (product_id: string, extra: Partial<PolarEvent["data"]> = {}) =>
  ({
    type: "order.paid",
    timestamp: "2026-12-01T10:00:00Z",
    data: { id: "ord_1", status: "paid", product_id, ...extra }
  }) as PolarEvent

const sub = (
  type: string,
  product_id: string,
  status: string,
  current_period_end: string | null,
  timestamp = "2026-12-01T10:00:00Z"
): PolarEvent => ({
  type,
  timestamp,
  data: { id: "sub_1", status, product_id, current_period_end }
})

describe("resolveAccess", () => {
  it("grants lifetime on order.paid for the lifetime product", () => {
    expect(resolveAccess(order("prod_lifetime"), null, products)).toEqual({
      access_status: "lifetime",
      polar_order_id: "ord_1",
      current_period_end: null,
      last_polar_event_at: "2026-12-01T10:00:00Z"
    })
  })

  it("ignores order.created, even for the lifetime product", () => {
    const e = { ...order("prod_lifetime"), type: "order.created" }
    expect(resolveAccess(e, null, products)).toBeNull()
  })

  it("does not grant lifetime for an order of a subscription product", () => {
    expect(resolveAccess(order("prod_monthly"), null, products)).toBeNull()
    expect(
      resolveAccess(
        order("prod_yearly", { status: "paid" }),
        row({}),
        products
      )
    ).toBeNull()
  })

  it("ignores an unpaid lifetime order", () => {
    expect(
      resolveAccess(order("prod_lifetime", { status: "pending" }), null, products)
    ).toBeNull()
  })

  it("grants yearly on a yearly subscription", () => {
    const e = sub("subscription.active", "prod_yearly", "active", "2027-12-01T00:00:00Z")
    expect(resolveAccess(e, null, products)).toMatchObject({
      access_status: "yearly",
      polar_subscription_id: "sub_1",
      current_period_end: "2027-12-01T00:00:00Z"
    })
  })

  it("extends the period on a monthly renewal", () => {
    const current = row({
      access_status: "pro",
      polar_subscription_id: "sub_1",
      current_period_end: "2027-01-01T00:00:00Z",
      last_polar_event_at: "2026-12-01T10:00:00Z"
    })
    const e = sub(
      "subscription.updated",
      "prod_monthly",
      "active",
      "2027-02-01T00:00:00Z",
      "2027-01-01T00:05:00Z"
    )
    expect(resolveAccess(e, current, products)).toMatchObject({
      access_status: "pro",
      current_period_end: "2027-02-01T00:00:00Z"
    })
  })

  it("keeps access until period end on cancel-at-period-end", () => {
    const current = row({
      access_status: "pro",
      polar_subscription_id: "sub_1",
      current_period_end: "2027-01-01T00:00:00Z",
      last_polar_event_at: "2026-12-01T10:00:00Z"
    })
    const e = sub(
      "subscription.canceled",
      "prod_monthly",
      "active",
      "2027-01-01T00:00:00Z",
      "2026-12-10T00:00:00Z"
    )
    expect(resolveAccess(e, current, products)).toMatchObject({
      access_status: "pro",
      current_period_end: "2027-01-01T00:00:00Z"
    })
  })

  it("sets free on revoke of the tied subscription", () => {
    const current = row({
      access_status: "pro",
      polar_subscription_id: "sub_1",
      current_period_end: "2027-01-01T00:00:00Z",
      last_polar_event_at: "2026-12-01T10:00:00Z"
    })
    const e = sub("subscription.revoked", "prod_monthly", "canceled", null, "2027-01-01T00:00:00Z")
    expect(resolveAccess(e, current, products)).toMatchObject({
      access_status: "free",
      current_period_end: null
    })
  })

  it("does not revoke a different subscription or a trial", () => {
    const e = sub("subscription.revoked", "prod_monthly", "canceled", null)
    expect(
      resolveAccess(e, row({ access_status: "trial", current_period_end: "2027-01-01T00:00:00Z" }), products)
    ).toBeNull()
    expect(
      resolveAccess(e, row({ access_status: "pro", polar_subscription_id: "sub_other" }), products)
    ).toBeNull()
  })

  it("ignores an event older than the last applied one", () => {
    const current = row({
      access_status: "free",
      polar_subscription_id: "sub_1",
      last_polar_event_at: "2027-01-01T00:00:00Z"
    })
    const stale = sub(
      "subscription.updated",
      "prod_monthly",
      "active",
      "2027-01-01T00:00:00Z",
      "2026-12-15T00:00:00Z"
    )
    expect(resolveAccess(stale, current, products)).toBeNull()
  })

  it("never changes a lifetime user on subscription events", () => {
    const current = row({ access_status: "lifetime", polar_order_id: "ord_0" })
    for (const type of [
      "subscription.created",
      "subscription.active",
      "subscription.updated",
      "subscription.canceled",
      "subscription.revoked"
    ]) {
      expect(
        resolveAccess(sub(type, "prod_yearly", "active", "2027-12-01T00:00:00Z"), current, products)
      ).toBeNull()
    }
  })

  it("is idempotent for a redelivered event", () => {
    const e = sub("subscription.active", "prod_yearly", "active", "2027-12-01T00:00:00Z")
    const first = resolveAccess(e, null, products)!
    const after = row({ ...first })
    expect(resolveAccess(e, after, products)).toEqual(first)
    const life = resolveAccess(order("prod_lifetime"), null, products)!
    expect(resolveAccess(order("prod_lifetime"), row({ ...life }), products)).toBeNull()
  })

  it("does not grant on a past_due subscription", () => {
    const e = sub("subscription.updated", "prod_monthly", "past_due", "2027-01-01T00:00:00Z")
    expect(resolveAccess(e, null, products)).toBeNull()
  })
})
