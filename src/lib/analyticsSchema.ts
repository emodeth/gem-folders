// Analytics schema: the only events and properties that may ever be sent.
// Pure module (no chrome APIs) so it can be unit tested.
//
// Privacy rule: never add a property that can hold user text (chat titles,
// folder names, prompts, emails). Strings are only allowed from the closed
// enums below; anything else is dropped at runtime.

export const PAYWALL_REASONS = [
  "folder_limit",
  "subfolder_limit",
  "bookmark_limit",
  "prompt_limit",
  "export_limit",
  "pro_feature",
  "upgrade_click",
  "trial_offer",
  "other"
] as const
export type PaywallReason = (typeof PAYWALL_REASONS)[number]

export const DOM_COMPONENTS = [
  "folder_widget",
  "sidebar_actions",
  "native_menu",
  "conversation_list",
  "prompt_box",
  "conversation_view",
  "gems_list"
] as const
export type DomComponent = (typeof DOM_COMPONENTS)[number]

// Stable names for Gemini DOM anchors (never the selector string itself).
export const DOM_SELECTOR_KEYS = [
  "SIDE_NAV",
  "CONVERSATIONS_LIST",
  "CONVERSATION_ITEM",
  "CHAT_ACTIONS_MENU",
  "SIDEBAR_HEADER",
  "PROMPT_INPUT",
  "CONVERSATION_CONTAINER",
  "USER_TURN",
  "MODEL_TURN",
  "GEMS_LIST",
  "GEM_ITEM",
  "CONVERSATION_MENU_PANEL"
] as const
export type DomSelectorKey = (typeof DOM_SELECTOR_KEYS)[number]

const NUMBER = "number" as const
const BOOLEAN = "boolean" as const
type PropSpec = typeof NUMBER | typeof BOOLEAN | readonly string[]

export const PROP_SPECS = {
  from_version_major: NUMBER,
  mode: ["extension_only", "integrated"],
  total_folders: NUMBER,
  depth: NUMBER,
  total_chats_in_folders: NUMBER,
  total_bookmarks: NUMBER,
  result_count: NUMBER,
  limit_type: ["folder", "bookmark", "subfolder", "prompt"],
  reason: PAYWALL_REASONS,
  method: ["google", "magic_link"],
  plan: ["lifetime", "yearly", "monthly"],
  component: DOM_COMPONENTS,
  selector_key: DOM_SELECTOR_KEYS
} as const satisfies Record<string, PropSpec>

export type AnalyticsEvent =
  | "extension_installed"
  | "extension_updated"
  | "welcome_page_viewed"
  | "onboarding_completed"
  | "folder_created"
  | "first_folder_created"
  | "chat_added_to_folder"
  | "bookmark_added"
  | "search_used"
  | "limit_hit"
  | "sign_in_prompt_viewed"
  | "signed_in"
  | "paywall_viewed"
  | "plan_clicked"
  | "trial_started"
  | "trial_ended"
  | "purchase_completed"
  | "dom_injection_failed"

export const ANALYTICS_EVENTS: readonly AnalyticsEvent[] = [
  "extension_installed",
  "extension_updated",
  "welcome_page_viewed",
  "onboarding_completed",
  "folder_created",
  "first_folder_created",
  "chat_added_to_folder",
  "bookmark_added",
  "search_used",
  "limit_hit",
  "sign_in_prompt_viewed",
  "signed_in",
  "paywall_viewed",
  "plan_clicked",
  "trial_started",
  "trial_ended",
  "purchase_completed",
  "dom_injection_failed"
]

type Specs = typeof PROP_SPECS
type ValueOf<S> = S extends typeof NUMBER
  ? number
  : S extends typeof BOOLEAN
    ? boolean
    : S extends readonly (infer U)[]
      ? U
      : never

export type SafeProps = { [K in keyof Specs]?: ValueOf<Specs[K]> }

export const TIERS = ["anon", "free", "trial", "pro", "yearly", "lifetime"] as const
export type Tier = (typeof TIERS)[number]
export const BROWSERS = ["chrome", "edge", "firefox"] as const
export type Browser = (typeof BROWSERS)[number]

/** Drops any property that is not in PROP_SPECS or does not match its type/enum. */
export function sanitizeProps(props: unknown): SafeProps {
  const out: Record<string, number | boolean | string> = {}
  if (!props || typeof props !== "object") return out
  for (const [key, value] of Object.entries(props as Record<string, unknown>)) {
    const spec = (PROP_SPECS as Record<string, PropSpec>)[key]
    if (!spec) continue
    if (spec === NUMBER) {
      if (typeof value === "number" && Number.isFinite(value)) out[key] = value
    } else if (spec === BOOLEAN) {
      if (typeof value === "boolean") out[key] = value
    } else if (typeof value === "string" && spec.includes(value)) {
      out[key] = value
    }
  }
  return out as SafeProps
}

export function isAnalyticsEvent(name: unknown): name is AnalyticsEvent {
  return (
    typeof name === "string" &&
    (ANALYTICS_EVENTS as readonly string[]).includes(name)
  )
}

/** Maps the free-form reasons used across the UI to the analytics enum. */
export function toPaywallReason(reason: unknown): PaywallReason {
  if (typeof reason !== "string") return "other"
  const normalized = reason.trim().toLowerCase().replace(/[\s-]+/g, "_")
  return (PAYWALL_REASONS as readonly string[]).includes(normalized)
    ? (normalized as PaywallReason)
    : "other"
}

export function limitTypeForReason(
  reason: PaywallReason
): SafeProps["limit_type"] | undefined {
  switch (reason) {
    case "folder_limit":
      return "folder"
    case "subfolder_limit":
      return "subfolder"
    case "bookmark_limit":
      return "bookmark"
    case "prompt_limit":
      return "prompt"
    default:
      return undefined
  }
}
