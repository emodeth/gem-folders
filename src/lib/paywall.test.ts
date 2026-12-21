import {
  buildCheckoutUrl,
  hasActiveAccess,
  resolveAccessLevel
} from "../types/subscription"
import {
  englishOrdinal,
  getTrialPhase,
  isTrialAvailable,
  selectPaywallHeadline
} from "./paywall"

const NOW = new Date("2026-12-21T12:00:00Z")
const DAY = 24 * 60 * 60 * 1000
const inDays = (d: number) => new Date(NOW.getTime() + d * DAY).toISOString()
const counts = { totalFolderCount: 10, bookmarkCount: 10 }

describe("selectPaywallHeadline", () => {
  it("asks for the next folder on the folder limit", () => {
    expect(selectPaywallHeadline("folder limit", counts)).toEqual({
      key: "paywallHeadlineFolder",
      vars: { count: 11, ordinal: "11th" }
    })
  })

  it("asks for the next bookmark on the bookmark limit", () => {
    const h = selectPaywallHeadline("bookmark limit", { totalFolderCount: 3, bookmarkCount: 20 })
    expect(h).toEqual({ key: "paywallHeadlineBookmark", vars: { count: 21, ordinal: "21st" } })
  })

  it("handles the subfolder limit and the trial offer", () => {
    expect(selectPaywallHeadline("subfolder limit", counts).key).toBe("paywallHeadlineSubfolder")
    expect(selectPaywallHeadline("trial_offer", counts)).toEqual({
      key: "paywallHeadlineTrial",
      vars: { days: 7 }
    })
  })

  it("handles the prompt limit", () => {
    expect(selectPaywallHeadline("prompt limit", counts).key).toBe("paywallHeadlinePrompt")
    expect(selectPaywallHeadline("export limit", counts).key).toBe("paywallHeadlineExport")
    expect(selectPaywallHeadline("pro feature", counts).key).toBe("paywallHeadlineProFeature")
  })

  it("falls back to a generic headline", () => {
    expect(selectPaywallHeadline(undefined, counts).key).toBe("paywallHeadlineGeneric")
    expect(selectPaywallHeadline("upgrade_click", counts).key).toBe("paywallHeadlineGeneric")
    expect(selectPaywallHeadline("something else", counts).key).toBe("paywallHeadlineGeneric")
  })
})

describe("englishOrdinal", () => {
  it.each([
    [1, "1st"],
    [2, "2nd"],
    [3, "3rd"],
    [4, "4th"],
    [11, "11th"],
    [12, "12th"],
    [13, "13th"],
    [22, "22nd"],
    [101, "101st"],
    [111, "111th"]
  ])("%i -> %s", (n, expected) => {
    expect(englishOrdinal(n)).toBe(expected)
  })
})

describe("isTrialAvailable", () => {
  it("is never available to anonymous users", () => {
    expect(isTrialAvailable(false, null, NOW)).toBe(false)
  })

  it("is available to a signed-in user without an access row", () => {
    expect(isTrialAvailable(true, null, NOW)).toBe(true)
  })

  it("is available to a free user who never used it", () => {
    expect(
      isTrialAvailable(true, { access_status: "free", current_period_end: null, trial_used_at: null }, NOW)
    ).toBe(true)
  })

  it("is not available once used, even after it ended", () => {
    expect(
      isTrialAvailable(
        true,
        { access_status: "free", current_period_end: inDays(-3), trial_used_at: inDays(-10) },
        NOW
      )
    ).toBe(false)
    expect(
      isTrialAvailable(
        true,
        { access_status: "trial", current_period_end: inDays(3), trial_used_at: inDays(-4) },
        NOW
      )
    ).toBe(false)
  })

  it("is not available with paid access", () => {
    expect(
      isTrialAvailable(true, { access_status: "lifetime", current_period_end: null, trial_used_at: null }, NOW)
    ).toBe(false)
    expect(
      isTrialAvailable(true, { access_status: "pro", current_period_end: inDays(10), trial_used_at: null }, NOW)
    ).toBe(false)
  })

  it("is available after a paid subscription lapsed without a trial", () => {
    expect(
      isTrialAvailable(true, { access_status: "pro", current_period_end: inDays(-1), trial_used_at: null }, NOW)
    ).toBe(true)
  })
})

describe("trial access level", () => {
  it("counts an unexpired trial as active and expired as free", () => {
    const active = { access_status: "trial" as const, current_period_end: inDays(2) }
    const expired = { access_status: "trial" as const, current_period_end: inDays(-1) }
    expect(resolveAccessLevel(active, NOW)).toBe("trial")
    expect(hasActiveAccess(active, NOW)).toBe(true)
    expect(resolveAccessLevel(expired, NOW)).toBe("free")
    expect(hasActiveAccess(expired, NOW)).toBe(false)
  })
})

describe("getTrialPhase", () => {
  const trial = (end: string) => ({ access_status: "trial" as const, current_period_end: end, trial_used_at: inDays(-5) })

  it("is none without a trial", () => {
    expect(getTrialPhase(null, NOW)).toEqual({ phase: "none" })
    expect(getTrialPhase({ access_status: "lifetime", current_period_end: null, trial_used_at: inDays(-30) }, NOW)).toEqual({ phase: "none" })
  })

  it("is active early in the trial", () => {
    expect(getTrialPhase(trial(inDays(5)), NOW)).toMatchObject({ phase: "active", daysLeft: 5 })
  })

  it("is ending_soon within 2 days of the end", () => {
    expect(getTrialPhase(trial(inDays(2)), NOW)).toMatchObject({ phase: "ending_soon", daysLeft: 2 })
    expect(getTrialPhase(trial(inDays(0.25)), NOW)).toMatchObject({ phase: "ending_soon", daysLeft: 1 })
  })

  it("is ended after the end", () => {
    expect(getTrialPhase(trial(inDays(-0.1)), NOW)).toMatchObject({ phase: "ended" })
  })
})

describe("buildCheckoutUrl", () => {
  const base = "https://buy.polar.sh/polar_cl_test"

  it("adds the user and no discount by default", () => {
    const url = new URL(buildCheckoutUrl(base, { id: "u1", email: "a@b.co" }))
    expect(url.searchParams.get("reference_id")).toBe("u1")
    expect(url.searchParams.get("customer_email")).toBe("a@b.co")
    expect(url.searchParams.has("discount_code")).toBe(false)
  })

  it("appends the discount code when set", () => {
    const url = new URL(buildCheckoutUrl(base, null, "LAUNCH20"))
    expect(url.searchParams.get("discount_code")).toBe("LAUNCH20")
    expect(url.searchParams.has("reference_id")).toBe(false)
  })

  it("ignores empty discount codes", () => {
    expect(new URL(buildCheckoutUrl(base, null, "  ")).searchParams.has("discount_code")).toBe(false)
    expect(new URL(buildCheckoutUrl(base, null, null)).searchParams.has("discount_code")).toBe(false)
  })
})
