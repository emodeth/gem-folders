// Install / update / uninstall handling for the background worker.
// Kept free of Supabase imports so it can be unit tested with a mocked
// `chrome` global.
import {
  daysSinceInstall,
  detectBrowser,
  ensureInstallId,
  trackBackground
} from "./analyticsBackground"
import type { Browser } from "./analyticsSchema"
import { WHATS_NEW_TAB_ENABLED } from "./featureFlags"

export const UNINSTALL_BASE_URL = "https://www.gemfolders.com/uninstall"
export const WELCOME_PAGE = "tabs/welcome.html"
export const WHATS_NEW_PAGE = "tabs/whats-new.html"

export interface UninstallUrlParams {
  version: string
  daysSinceInstall: number
  browser: Browser
}

/**
 * Builds the uninstall survey URL. Only the extension version, whole days
 * since install and the browser family are sent: no ids, no email.
 */
export function buildUninstallUrl({
  version,
  daysSinceInstall: days,
  browser
}: UninstallUrlParams): string {
  const safeDays = Number.isFinite(days) ? Math.max(0, Math.floor(days)) : 0
  const params = new URLSearchParams({
    v: version,
    d: String(safeDays),
    b: browser
  })
  return `${UNINSTALL_BASE_URL}?${params.toString()}`
}

/** Points the browser's uninstall page at our survey with fresh params. */
export async function refreshUninstallUrl(): Promise<void> {
  try {
    const url = buildUninstallUrl({
      version: chrome.runtime.getManifest().version,
      daysSinceInstall: await daysSinceInstall(),
      browser: detectBrowser()
    })
    await chrome.runtime.setUninstallURL(url)
  } catch {
    // Never let this break the service worker.
  }
}

export interface InstallFlowOptions {
  whatsNewTabEnabled?: boolean
}

export async function handleInstalled(
  details: chrome.runtime.InstalledDetails,
  { whatsNewTabEnabled = WHATS_NEW_TAB_ENABLED }: InstallFlowOptions = {}
): Promise<void> {
  try {
    await ensureInstallId()
  } catch {
    // Storage failures must not block the welcome tab.
  }

  if (details.reason === "install") {
    await trackBackground("extension_installed")
    await chrome.tabs.create({ url: chrome.runtime.getURL(WELCOME_PAGE) })
  } else if (details.reason === "update") {
    const major = Number.parseInt(details.previousVersion || "", 10)
    await trackBackground(
      "extension_updated",
      Number.isFinite(major) ? { from_version_major: major } : {}
    )
    if (whatsNewTabEnabled) {
      await chrome.tabs.create({ url: chrome.runtime.getURL(WHATS_NEW_PAGE) })
    }
  }

  if (details.reason === "install" || details.reason === "update") {
    await refreshUninstallUrl()
  }
}
