export interface Settings {
  language: "en" | "es" | "de" | "tr"
  languagePreferenceSet: boolean
  openOnStartup: boolean
  hideBookmarksFromSidebar: boolean
  hideFoldersFromSidebar: boolean
  hideAddToFolderFromSidebar: boolean
  sidebarButtonPosition: "top" | "bottom"
  hasSeenOnboarding: boolean
  shareUsageData: boolean
}

const SETTINGS_KEY = "gemfolders-organizer-settings"

export const DEFAULT_SETTINGS: Settings = {
  language: "en",
  languagePreferenceSet: false,
  openOnStartup: false,
  hideBookmarksFromSidebar: false,
  hideFoldersFromSidebar: false,
  hideAddToFolderFromSidebar: false,
  sidebarButtonPosition: "bottom",
  hasSeenOnboarding: false,
  shareUsageData: true
}

export const getSettings = (): Promise<Settings> => {
  return new Promise((resolve) => {
    chrome.storage.local.get([SETTINGS_KEY], (result) => {
      const storedSettings = result[SETTINGS_KEY] || {}
      const languagePreferenceSet =
        storedSettings.languagePreferenceSet ??
        (storedSettings.language && storedSettings.language !== "en") ??
        false
      const detectedLanguage = languagePreferenceSet
        ? undefined
        : getLanguageFromUrl(globalThis.location?.href)

      resolve({
        ...DEFAULT_SETTINGS,
        ...storedSettings,
        ...(detectedLanguage ? { language: detectedLanguage } : {}),
        languagePreferenceSet
      })
    })
  })
}

export const getLanguageFromUrl = (
  url: string | undefined
): Settings["language"] | undefined => {
  if (!url) return undefined

  try {
    const language = new URL(url).searchParams.get("hl")?.toLowerCase().split("-")[0]
    return language === "en" || language === "es" || language === "de" || language === "tr"
      ? language
      : undefined
  } catch {
    return undefined
  }
}

export const saveSettings = (settings: Settings): Promise<void> => {
  return new Promise((resolve) => {
    chrome.storage.local.set({ [SETTINGS_KEY]: settings }, () => {
      resolve()
    })
  })
}

export const getLanguageFromLocale = (
  locale: string | undefined
): Settings["language"] | undefined => {
  const language = locale?.toLowerCase().split(/[-_]/)[0]
  return language === "en" || language === "es" || language === "de" || language === "tr"
    ? language
    : undefined
}

/**
 * Language for extension pages outside Gemini (welcome, what's new): the
 * stored choice if the user picked one, otherwise the browser language.
 */
export const resolvePageLanguage = (
  stored: Partial<Settings> | undefined,
  browserLocale: string | undefined
): Settings["language"] => {
  if (stored?.languagePreferenceSet && stored.language) {
    return getLanguageFromLocale(stored.language) ?? "en"
  }
  return getLanguageFromLocale(browserLocale) ?? "en"
}

/** Reads stored settings and resolves the page language. */
export const getPageLanguage = (): Promise<Settings["language"]> =>
  new Promise((resolve) => {
    const browserLocale = globalThis.navigator?.language
    try {
      chrome.storage.local.get([SETTINGS_KEY], (result) => {
        resolve(resolvePageLanguage(result?.[SETTINGS_KEY], browserLocale))
      })
    } catch {
      resolve(resolvePageLanguage(undefined, browserLocale))
    }
  })
