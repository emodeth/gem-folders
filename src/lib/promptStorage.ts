import {
  getCurrentUserId,
  markLocalUnowned,
  pushPrompts
} from "./cloudStorage"
import { sanitizePrompts, type SavedPrompt } from "./prompts"

const STORAGE_KEY = "gemfolders-prompts"

/** Fired on window whenever the saved prompts change on this page. */
export const PROMPTS_CHANGED_EVENT = "gemfolders-prompts-changed"

export const getPrompts = async (): Promise<SavedPrompt[]> =>
  new Promise((resolve) => {
    chrome.storage.local.get([STORAGE_KEY], (result) => {
      resolve(sanitizePrompts(result[STORAGE_KEY]))
    })
  })

export const savePromptsLocal = async (prompts: SavedPrompt[]): Promise<void> =>
  new Promise((resolve) => {
    chrome.storage.local.set({ [STORAGE_KEY]: prompts }, () => resolve())
  })

/** Saves locally, then pushes to the user's own cloud row when signed in. */
export const savePrompts = async (prompts: SavedPrompt[]): Promise<void> => {
  await savePromptsLocal(prompts)
  const userId = await getCurrentUserId()
  if (userId) {
    pushPrompts(userId, prompts).catch(() => {
      // Sync is best effort; local data stays the source of truth.
    })
  } else {
    await markLocalUnowned("prompts")
  }
}

export const notifyPromptsChanged = (prompts: SavedPrompt[]) => {
  globalThis.dispatchEvent(
    new CustomEvent(PROMPTS_CHANGED_EVENT, { detail: { prompts } })
  )
}

/** Other tabs/pages edited prompts: keep this page in sync. */
export const onPromptsStorageChanged = (
  callback: (prompts: SavedPrompt[]) => void
): (() => void) => {
  const listener = (
    changes: Record<string, chrome.storage.StorageChange>,
    areaName: string
  ) => {
    if (areaName === "local" && changes[STORAGE_KEY]) {
      callback(sanitizePrompts(changes[STORAGE_KEY].newValue))
    }
  }
  chrome.storage.onChanged.addListener(listener)
  return () => chrome.storage.onChanged.removeListener(listener)
}
