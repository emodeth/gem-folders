// Pure paywall/trial helpers (no chrome or React APIs) so they can be unit tested.
import { hasPaidAccess, type UserAccess } from "../types/subscription"
import { toPaywallReason } from "./analyticsSchema"

export const TRIAL_DAYS = 7
export const TRIAL_REMINDER_DAYS = 2
const DAY_MS = 24 * 60 * 60 * 1000

export type PaywallHeadlineKey =
  | "paywallHeadlineFolder"
  | "paywallHeadlineSubfolder"
  | "paywallHeadlineBookmark"
  | "paywallHeadlineTrial"
  | "paywallHeadlinePrompt"
  | "paywallHeadlineExport"
  | "paywallHeadlineProFeature"
  | "paywallHeadlineGeneric"

export interface PaywallHeadline {
  key: PaywallHeadlineKey
  vars: Record<string, string | number>
}

/** English ordinal (1st, 2nd, 3rd, 11th, 21st...). Other languages format the number in their template. */
export function englishOrdinal(n: number): string {
  const mod100 = n % 100
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`
  switch (n % 10) {
    case 1:
      return `${n}st`
    case 2:
      return `${n}nd`
    case 3:
      return `${n}rd`
    default:
      return `${n}th`
  }
}

/** Picks the paywall headline from the (free-form) reason that opened it. */
export function selectPaywallHeadline(
  rawReason: unknown,
  counts: { totalFolderCount: number; bookmarkCount: number }
): PaywallHeadline {
  const reason = toPaywallReason(rawReason)
  switch (reason) {
    case "folder_limit": {
      const next = counts.totalFolderCount + 1
      return { key: "paywallHeadlineFolder", vars: { count: next, ordinal: englishOrdinal(next) } }
    }
    case "subfolder_limit":
      return { key: "paywallHeadlineSubfolder", vars: {} }
    case "bookmark_limit": {
      const next = counts.bookmarkCount + 1
      return { key: "paywallHeadlineBookmark", vars: { count: next, ordinal: englishOrdinal(next) } }
    }
    case "pro_feature":
      return { key: "paywallHeadlineProFeature", vars: {} }
    case "export_limit":
      return { key: "paywallHeadlineExport", vars: {} }
    case "prompt_limit":
      return { key: "paywallHeadlinePrompt", vars: {} }
    case "trial_offer":
      return { key: "paywallHeadlineTrial", vars: { days: TRIAL_DAYS } }
    default:
      return { key: "paywallHeadlineGeneric", vars: {} }
  }
}

type TrialAccessRow =
  | Pick<UserAccess, "access_status" | "current_period_end" | "trial_used_at">
  | null
  | undefined

/** The trial can be offered to a signed-in user with no paid access who never used it. */
export function isTrialAvailable(
  isSignedIn: boolean,
  access: TrialAccessRow,
  now: Date = new Date()
): boolean {
  if (!isSignedIn) return false
  if (hasPaidAccess(access, now)) return false
  if (access?.access_status === "trial") return false
  return !access?.trial_used_at
}

export type TrialPhase =
  | { phase: "none" }
  | { phase: "active"; endsAt: Date; daysLeft: number }
  | { phase: "ending_soon"; endsAt: Date; daysLeft: number }
  | { phase: "ended"; endsAt: Date }

/** Where the user is in the trial. "ended" only when the trial expired without a paid upgrade. */
export function getTrialPhase(access: TrialAccessRow, now: Date = new Date()): TrialPhase {
  if (!access || access.access_status !== "trial" || !access.current_period_end) {
    return { phase: "none" }
  }
  const endsAt = new Date(access.current_period_end)
  const msLeft = endsAt.getTime() - now.getTime()
  if (Number.isNaN(msLeft)) return { phase: "none" }
  if (msLeft <= 0) return { phase: "ended", endsAt }
  const daysLeft = Math.max(1, Math.ceil(msLeft / DAY_MS))
  if (msLeft <= TRIAL_REMINDER_DAYS * DAY_MS) return { phase: "ending_soon", endsAt, daysLeft }
  return { phase: "active", endsAt, daysLeft }
}
