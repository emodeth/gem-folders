// Enables tier limits and paywall prompts. Set to false to make
// every feature free (e.g. if Supabase becomes unavailable again).
export const PAYWALL_ENABLED = true

// Shows the Account tab (sign-in). Set to false to hide it if
// Supabase auth becomes unavailable again.
export const AUTH_ENABLED = true

// Which plan the paywall presents as the big primary card. The other plan is
// shown as a small text link under "Other options".
export const PAYWALL_PRIMARY_PLAN: "lifetime" | "monthly" = "lifetime"

// Polar discount code appended to checkout links (and shown as a "Launch
// offer" badge). Set to null when no promotion is running.
export const ACTIVE_DISCOUNT_CODE: string | null = null

// Upcoming Pro features listed on the paywall. Flip status to "new" once a
// feature ships so it shows a "New" badge instead of "Coming soon".
export type ProFeatureStatus = "soon" | "new"
export type ProFeatureId = "prompt_library" | "export" | "bulk_actions"
export const PRO_UPCOMING_FEATURES: { id: ProFeatureId; status: ProFeatureStatus }[] = [
  { id: "prompt_library", status: "soon" },
  { id: "export", status: "soon" },
  { id: "bulk_actions", status: "soon" }
]

// Shows a calm, dismissible notice (at most once per day) when an expected
// Gemini DOM anchor is missing. Detection and reporting run regardless.
export const DOM_BREAKAGE_NOTICE_ENABLED = true

// Opens a "What's new" tab after an extension update. Off by default so
// updates stay silent.
export const WHATS_NEW_TAB_ENABLED = false
