// UI / content-script side analytics. Sends events to the background worker,
// which sanitizes, batches and delivers them. Safe to call anywhere.
import {
  sanitizeProps,
  type AnalyticsEvent,
  type SafeProps,
  type Tier
} from "./analyticsSchema"

export type { AnalyticsEvent, SafeProps } from "./analyticsSchema"

const send = (message: Record<string, unknown>) => {
  try {
    const result = chrome.runtime?.sendMessage?.(message) as
      | Promise<unknown>
      | undefined
    result?.catch?.(() => undefined)
  } catch {
    // extension context invalidated, etc.
  }
}

export function track(event: AnalyticsEvent, props?: SafeProps): void {
  send({ type: "ANALYTICS_TRACK", event, props: sanitizeProps(props) })
}

export function identify(userId: string): void {
  send({ type: "ANALYTICS_IDENTIFY", userId })
}

export function setAnalyticsTier(tier: Tier): void {
  send({ type: "ANALYTICS_SET_TIER", tier })
}

const lastTracked = new Map<string, number>()

/** Tracks at most once per `intervalMs` for the given key. */
export function trackThrottled(
  key: string,
  intervalMs: number,
  event: AnalyticsEvent,
  props?: SafeProps
): void {
  const now = Date.now()
  if (now - (lastTracked.get(key) ?? 0) < intervalMs) return
  lastTracked.set(key, now)
  track(event, props)
}
