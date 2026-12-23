// The welcome page can't sign in or start a trial itself. It leaves this note,
// and the Gemini tab opens the trial offer once onboarding is done.
export const TRIAL_INTENT_KEY = "gemfolders-trial-intent"
const MAX_AGE_MS = 24 * 60 * 60 * 1000

export const requestTrial = async (now = Date.now()): Promise<void> => {
  await chrome.storage.local.set({ [TRIAL_INTENT_KEY]: now })
}

/** True once per request; stale requests are dropped. */
export const consumeTrialRequest = async (now = Date.now()): Promise<boolean> => {
  const stored = (await chrome.storage.local.get([TRIAL_INTENT_KEY]))[TRIAL_INTENT_KEY]
  if (typeof stored !== "number") return false
  await chrome.storage.local.remove(TRIAL_INTENT_KEY)
  return now - stored < MAX_AGE_MS
}
