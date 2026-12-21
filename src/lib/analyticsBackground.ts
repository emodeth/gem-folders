// Background-side analytics: queues events and sends them to PostHog's HTTP
// batch API with fetch. No SDK, no remote code, no autocapture, no replay.
import {
  BROWSERS,
  isAnalyticsEvent,
  sanitizeProps,
  TIERS,
  type AnalyticsEvent,
  type Browser,
  type SafeProps,
  type Tier
} from "./analyticsSchema"

const POSTHOG_KEY = process.env.PLASMO_PUBLIC_POSTHOG_KEY || ""
const POSTHOG_HOST = (
  process.env.PLASMO_PUBLIC_POSTHOG_HOST || "https://eu.i.posthog.com"
).replace(/\/$/, "")

const SETTINGS_KEY = "gemfolders-organizer-settings"
export const INSTALL_ID_KEY = "gf_install_id"
export const INSTALLED_AT_KEY = "gf_installed_at"
const TIER_KEY = "gf_analytics_tier"
const IDENTIFIED_KEY = "gf_analytics_identified_user"
const QUEUE_KEY = "gf_analytics_queue"

const MAX_BATCH = 10
const FLUSH_INTERVAL_MS = 30_000

interface QueuedEvent {
  event: string
  properties: Record<string, unknown>
  timestamp: string
}

let queue: QueuedEvent[] = []
let flushTimer: ReturnType<typeof setTimeout> | null = null
let restored = false

const local = <T,>(keys: string[]) =>
  chrome.storage.local.get(keys) as Promise<Record<string, T>>

const sessionArea = (): chrome.storage.StorageArea | null =>
  (chrome.storage as { session?: chrome.storage.StorageArea }).session ?? null

export const isAnalyticsConfigured = () => POSTHOG_KEY.length > 0

export function detectBrowser(): Browser {
  const target = (process.env.PLASMO_BROWSER || "").toLowerCase()
  if ((BROWSERS as readonly string[]).includes(target)) return target as Browser
  const ua = globalThis.navigator?.userAgent || ""
  if (/Firefox\//.test(ua)) return "firefox"
  if (/Edg\//.test(ua)) return "edge"
  return "chrome"
}

async function isEnabled(): Promise<boolean> {
  if (!isAnalyticsConfigured()) return false
  const result = await local<{ shareUsageData?: boolean }>([SETTINGS_KEY])
  return result[SETTINGS_KEY]?.shareUsageData !== false
}

export async function ensureInstallId(): Promise<string> {
  const result = await local<string | number>([INSTALL_ID_KEY, INSTALLED_AT_KEY])
  let id = result[INSTALL_ID_KEY] as string | undefined
  if (!id) {
    id = crypto.randomUUID()
    await chrome.storage.local.set({
      [INSTALL_ID_KEY]: id,
      [INSTALLED_AT_KEY]: result[INSTALLED_AT_KEY] ?? Date.now()
    })
  }
  return id
}

export async function daysSinceInstall(): Promise<number> {
  const result = await local<number>([INSTALLED_AT_KEY])
  const at = Number(result[INSTALLED_AT_KEY]) || Date.now()
  return Math.max(0, Math.floor((Date.now() - at) / 86_400_000))
}

async function superProperties() {
  const stored = await local<unknown>([SETTINGS_KEY, TIER_KEY])
  const settings = (stored[SETTINGS_KEY] || {}) as { language?: string }
  const tier = TIERS.includes(stored[TIER_KEY] as Tier)
    ? (stored[TIER_KEY] as Tier)
    : "anon"
  return {
    extension_version: chrome.runtime.getManifest().version,
    browser: detectBrowser(),
    ui_language: settings.language || "en",
    tier,
    days_since_install: await daysSinceInstall(),
    $lib: "gemfolders-extension"
  }
}

async function persistQueue() {
  await sessionArea()?.set({ [QUEUE_KEY]: queue })
}

async function restoreQueue() {
  if (restored) return
  restored = true
  const area = sessionArea()
  if (!area) return
  const stored = (await area.get([QUEUE_KEY]))[QUEUE_KEY] as
    | QueuedEvent[]
    | undefined
  if (stored?.length) queue = [...stored, ...queue]
}

function scheduleFlush() {
  if (flushTimer) return
  flushTimer = setTimeout(() => {
    flushTimer = null
    void flush()
  }, FLUSH_INTERVAL_MS)
}

export async function clearQueue() {
  queue = []
  if (flushTimer) clearTimeout(flushTimer)
  flushTimer = null
  await sessionArea()?.remove(QUEUE_KEY)
}

export async function flush(): Promise<void> {
  await restoreQueue()
  if (!queue.length) return
  if (!(await isEnabled())) {
    await clearQueue()
    return
  }
  const batch = queue.splice(0, queue.length)
  await persistQueue()
  try {
    await fetch(`${POSTHOG_HOST}/batch/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ api_key: POSTHOG_KEY, batch }),
      keepalive: true
    })
  } catch {
    // Fail silently: analytics must never affect the extension.
  }
}

async function enqueue(event: string, properties: Record<string, unknown>) {
  if (!(await isEnabled())) {
    await clearQueue()
    return
  }
  await restoreQueue()
  queue.push({ event, properties, timestamp: new Date().toISOString() })
  await persistQueue()
  if (queue.length >= MAX_BATCH) {
    await flush()
  } else {
    scheduleFlush()
  }
}

export async function trackBackground(
  event: AnalyticsEvent,
  props?: SafeProps
): Promise<void> {
  try {
    if (!isAnalyticsEvent(event) || !(await isEnabled())) return
    const distinctId = await ensureInstallId()
    await enqueue(event, {
      ...(await superProperties()),
      ...sanitizeProps(props),
      distinct_id: distinctId
    })
  } catch {
    // ignore
  }
}

/** Links the random install id to the Supabase user id. Never sends email. */
export async function identifyUser(userId: unknown): Promise<void> {
  try {
    if (typeof userId !== "string" || !/^[0-9a-f-]{36}$/i.test(userId)) return
    if (!(await isEnabled())) return
    const stored = await local<string>([IDENTIFIED_KEY])
    if (stored[IDENTIFIED_KEY] === userId) return
    const installId = await ensureInstallId()
    await enqueue("$identify", {
      distinct_id: userId,
      $anon_distinct_id: installId,
      $lib: "gemfolders-extension"
    })
    await chrome.storage.local.set({ [IDENTIFIED_KEY]: userId })
  } catch {
    // ignore
  }
}

export async function setTier(tier: unknown): Promise<void> {
  if (TIERS.includes(tier as Tier)) {
    await chrome.storage.local.set({ [TIER_KEY]: tier })
  }
}

export interface AnalyticsMessage {
  type: "ANALYTICS_TRACK" | "ANALYTICS_IDENTIFY" | "ANALYTICS_SET_TIER"
  event?: string
  props?: unknown
  userId?: string
  tier?: string
}

/** Registers background listeners. Call once from background.ts. */
export function initAnalyticsBackground() {
  chrome.runtime.onMessage.addListener((message: AnalyticsMessage) => {
    if (!message || typeof message.type !== "string") return
    if (message.type === "ANALYTICS_TRACK" && isAnalyticsEvent(message.event)) {
      void trackBackground(message.event, sanitizeProps(message.props))
    } else if (message.type === "ANALYTICS_IDENTIFY") {
      void identifyUser(message.userId)
    } else if (message.type === "ANALYTICS_SET_TIER") {
      void setTier(message.tier)
    }
  })

  // Clear the queue right away when the user turns sharing off.
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local" || !changes[SETTINGS_KEY]) return
    if (changes[SETTINGS_KEY].newValue?.shareUsageData === false) {
      void clearQueue()
    }
  })

  chrome.runtime.onSuspend?.addListener(() => {
    void flush()
  })

  // Send anything left from a previous service-worker lifetime.
  void flush()
}
