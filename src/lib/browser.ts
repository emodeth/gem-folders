// Which browser this build runs in. Pure module (no chrome APIs) so it can be
// used from content scripts, extension pages and the background, and tested.
import { BROWSERS, type Browser } from "./analyticsSchema"

/**
 * Plasmo injects every bundle-config key as `PLASMO_<KEY>` at build time, so
 * `plasmo build --target=edge-mv3` inlines `process.env.PLASMO_BROWSER` as
 * "edge" (and "chrome" / "firefox" for the other targets). The user agent is
 * only a fallback for unknown targets and for tests.
 */
export function detectBrowser(
  target: string | undefined = process.env.PLASMO_BROWSER,
  userAgent: string = globalThis.navigator?.userAgent || ""
): Browser {
  const normalized = (target || "").toLowerCase()
  if ((BROWSERS as readonly string[]).includes(normalized)) {
    return normalized as Browser
  }
  if (normalized === "gecko") return "firefox"
  if (/Firefox\//.test(userAgent)) return "firefox"
  if (/Edg\//.test(userAgent)) return "edge"
  return "chrome"
}

/** Chrome's getAuthToken only works in Google Chrome itself. */
export const supportsChromeAuthToken = (browser: Browser = detectBrowser()) =>
  browser === "chrome"

/** Firefox has no externally_connectable, so the website can't message us. */
export const supportsExternallyConnectable = (
  browser: Browser = detectBrowser()
) => browser !== "firefox"
