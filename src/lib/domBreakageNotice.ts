import { DOM_BREAKAGE_NOTICE_ENABLED } from "./featureFlags"

export const DOM_NOTICE_LAST_SHOWN_KEY = "gemfolders-dom-notice-last-shown"
export const DOM_NOTICE_INTERVAL_MS = 24 * 60 * 60 * 1000

let claimedThisSession = false

/**
 * Decides whether the "Gemini's layout may have changed" notice may be shown
 * now: at most once per page session and at most once per day. Records the
 * time when it returns true. Never throws.
 */
export const claimDomBreakageNotice = async (
  now = Date.now()
): Promise<boolean> => {
  if (!DOM_BREAKAGE_NOTICE_ENABLED || claimedThisSession) return false
  claimedThisSession = true

  try {
    const stored = await chrome.storage.local.get(DOM_NOTICE_LAST_SHOWN_KEY)
    const lastShown = Number(stored?.[DOM_NOTICE_LAST_SHOWN_KEY]) || 0
    if (now - lastShown < DOM_NOTICE_INTERVAL_MS) return false
    await chrome.storage.local.set({ [DOM_NOTICE_LAST_SHOWN_KEY]: now })
    return true
  } catch {
    return false
  }
}
