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

// Prompt library: "Prompts" sidebar tab plus the in-prompt-box picker
// (Ctrl/Cmd+Shift+P, or "/" in an empty box). The prompt box selector is
// verified, so this ships on.
export const PROMPT_LIBRARY_ENABLED = true

// Export v2: folder chat lists as Markdown/CSV (free) and the open chat as
// Markdown (Pro). Off by default: the conversation DOM selectors are
// unverified stubs (see geminiDom.ts) until real DOM samples are provided.
export const EXPORT_V2_ENABLED = false

// Bulk actions: Shift/Ctrl/Cmd-click multi-select in the folder tree with a
// move / remove-from-folder action bar. Extension-only UI, so it ships on.
export const BULK_ACTIONS_ENABLED = true

// Gems organization: folders and pins for Gemini Gems in a sidebar tab. Off by
// default: the Gems list selectors are unverified stubs (see
// docs/GEMS_ORGANIZATION.md) until real DOM samples are provided.
export const GEMS_FOLDERS_ENABLED = false

// Upcoming Pro features listed on the paywall. Flip status to "new" once a
// feature ships so it shows a "New" badge instead of "Coming soon".
export type ProFeatureStatus = "soon" | "new"
export type ProFeatureId = "prompt_library" | "export" | "bulk_actions" | "gems_organization"
export const PRO_UPCOMING_FEATURES: { id: ProFeatureId; status: ProFeatureStatus }[] = [
  { id: "prompt_library", status: PROMPT_LIBRARY_ENABLED ? "new" : "soon" },
  { id: "export", status: EXPORT_V2_ENABLED ? "new" : "soon" },
  { id: "bulk_actions", status: BULK_ACTIONS_ENABLED ? "new" : "soon" },
  { id: "gems_organization", status: GEMS_FOLDERS_ENABLED ? "new" : "soon" }
]

// Shows a calm, dismissible notice (at most once per day) when an expected
// Gemini DOM anchor is missing. Detection and reporting run regardless.
export const DOM_BREAKAGE_NOTICE_ENABLED = true

// Opens a "What's new" tab after an extension update. Off by default so
// updates stay silent.
export const WHATS_NEW_TAB_ENABLED = false
