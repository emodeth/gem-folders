export const SUPPORTED_LANGUAGES = ["en", "es", "de", "tr", "pt-BR", "fr", "ja"] as const
export type SupportedLanguage = (typeof SUPPORTED_LANGUAGES)[number]

export interface Settings {
  language: SupportedLanguage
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

      resolve({
        ...DEFAULT_SETTINGS,
        ...storedSettings,
        language: resolveSettingsLanguage(
          { ...storedSettings, languagePreferenceSet },
          globalThis.location?.href,
          globalThis.navigator?.language
        ),
        languagePreferenceSet
      })
    })
  })
}

/**
 * Maps a BCP 47 locale or language code (e.g. "ja", "pt-PT", "fr_CA") to a
 * supported UI language. Portuguese variants all map to pt-BR.
 */
export const normalizeLanguage = (
  code: string | null | undefined
): SupportedLanguage | undefined => {
  const base = code?.trim().toLowerCase().split(/[-_]/)[0]
  if (!base) return undefined
  if (base === "pt") return "pt-BR"
  return (SUPPORTED_LANGUAGES as readonly string[]).includes(base)
    ? (base as SupportedLanguage)
    : undefined
}

/** Gemini's own UI language from the `?hl=` query parameter. */
export const getLanguageFromUrl = (
  url: string | undefined
): SupportedLanguage | undefined => {
  if (!url) return undefined

  try {
    return normalizeLanguage(new URL(url).searchParams.get("hl"))
  } catch {
    return undefined
  }
}

/**
 * Language for the Gemini sidebar: the user's explicit choice if they made
 * one, otherwise Gemini's `?hl=` URL language, then the browser language,
 * then English.
 */
export const resolveSettingsLanguage = (
  stored: Partial<Settings> | undefined,
  url: string | undefined,
  browserLocale: string | undefined
): SupportedLanguage => {
  if (stored?.languagePreferenceSet && stored.language) {
    return normalizeLanguage(stored.language) ?? "en"
  }
  return getLanguageFromUrl(url) ?? getLanguageFromLocale(browserLocale) ?? "en"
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
): SupportedLanguage | undefined => normalizeLanguage(locale)

/**
 * Language for extension pages outside Gemini (welcome, what's new): the
 * stored choice if the user picked one, otherwise the browser language.
 */
export const resolvePageLanguage = (
  stored: Partial<Settings> | undefined,
  browserLocale: string | undefined
): SupportedLanguage => resolveSettingsLanguage(stored, undefined, browserLocale)

/** Reads stored settings and resolves the page language. */
export const getPageLanguage = (): Promise<SupportedLanguage> =>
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
