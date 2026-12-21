// Enables tier limits and paywall prompts. Set to false to make
// every feature free (e.g. if Supabase becomes unavailable again).
export const PAYWALL_ENABLED = true

// Shows the Account tab (sign-in). Set to false to hide it if
// Supabase auth becomes unavailable again.
export const AUTH_ENABLED = true

// Shows a calm, dismissible notice (at most once per day) when an expected
// Gemini DOM anchor is missing. Detection and reporting run regardless.
export const DOM_BREAKAGE_NOTICE_ENABLED = true

// Opens a "What's new" tab after an extension update. Off by default so
// updates stay silent.
export const WHATS_NEW_TAB_ENABLED = false
