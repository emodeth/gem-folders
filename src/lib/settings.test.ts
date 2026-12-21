import {
  getLanguageFromLocale,
  getLanguageFromUrl,
  getSettings,
  normalizeLanguage,
  resolvePageLanguage,
  resolveSettingsLanguage
} from "./settings"

describe("normalizeLanguage / getLanguageFromLocale", () => {
  it.each([
    ["ja", "ja"],
    ["ja-JP", "ja"],
    ["pt", "pt-BR"],
    ["pt-BR", "pt-BR"],
    ["pt-PT", "pt-BR"],
    ["pt_br", "pt-BR"],
    ["fr", "fr"],
    ["fr-FR", "fr"],
    ["fr-CA", "fr"],
    ["es-419", "es"],
    ["de-AT", "de"],
    ["tr-TR", "tr"],
    ["en-GB", "en"]
  ])("maps %s to %s", (locale, expected) => {
    expect(normalizeLanguage(locale)).toBe(expected)
    expect(getLanguageFromLocale(locale)).toBe(expected)
  })

  it("returns undefined for unsupported or empty locales", () => {
    expect(getLanguageFromLocale("zh-CN")).toBeUndefined()
    expect(getLanguageFromLocale("")).toBeUndefined()
    expect(getLanguageFromLocale(undefined)).toBeUndefined()
  })
})

describe("getLanguageFromUrl", () => {
  it("reads Gemini's hl parameter", () => {
    expect(getLanguageFromUrl("https://gemini.google.com/app?hl=ja")).toBe("ja")
    expect(getLanguageFromUrl("https://gemini.google.com/app?hl=pt-BR")).toBe("pt-BR")
    expect(getLanguageFromUrl("https://gemini.google.com/app?hl=pt-PT")).toBe("pt-BR")
    expect(getLanguageFromUrl("https://gemini.google.com/app?hl=fr")).toBe("fr")
    expect(getLanguageFromUrl("https://gemini.google.com/app?hl=de")).toBe("de")
  })

  it("ignores missing, unsupported or invalid values", () => {
    expect(getLanguageFromUrl("https://gemini.google.com/app")).toBeUndefined()
    expect(getLanguageFromUrl("https://gemini.google.com/app?hl=zh-CN")).toBeUndefined()
    expect(getLanguageFromUrl("not a url")).toBeUndefined()
    expect(getLanguageFromUrl(undefined)).toBeUndefined()
  })
})

describe("resolveSettingsLanguage", () => {
  const gemini = "https://gemini.google.com/app"

  it("follows the browser language until the user picks one", () => {
    expect(resolveSettingsLanguage(undefined, gemini, "ja-JP")).toBe("ja")
    expect(resolveSettingsLanguage({ language: "en", languagePreferenceSet: false }, gemini, "fr-FR")).toBe("fr")
    expect(resolveSettingsLanguage(undefined, gemini, "pt-PT")).toBe("pt-BR")
  })

  it("lets Gemini's hl URL win over the browser locale", () => {
    expect(resolveSettingsLanguage(undefined, `${gemini}?hl=de`, "ja-JP")).toBe("de")
  })

  it("respects an explicit choice over the URL and the browser", () => {
    expect(
      resolveSettingsLanguage({ language: "tr", languagePreferenceSet: true }, `${gemini}?hl=de`, "ja-JP")
    ).toBe("tr")
    expect(
      resolveSettingsLanguage({ language: "pt-BR", languagePreferenceSet: true }, gemini, "ja-JP")
    ).toBe("pt-BR")
  })

  it("falls back to English", () => {
    expect(resolveSettingsLanguage(undefined, gemini, "zh-CN")).toBe("en")
    expect(resolveSettingsLanguage(undefined, undefined, undefined)).toBe("en")
  })

  it("resolves page language the same way, without a URL", () => {
    expect(resolvePageLanguage(undefined, "ja")).toBe("ja")
    expect(resolvePageLanguage({ language: "fr", languagePreferenceSet: true }, "ja")).toBe("fr")
  })
})

describe("getSettings with a Japanese browser profile", () => {
  const originalLanguage = Object.getOwnPropertyDescriptor(window.navigator, "language")
  let stored: Record<string, unknown> = {}

  beforeEach(() => {
    Object.defineProperty(window.navigator, "language", { value: "ja-JP", configurable: true })
    ;(globalThis as any).chrome = {
      storage: {
        local: {
          get: (_keys: string[], callback: (result: Record<string, unknown>) => void) =>
            callback(stored)
        }
      }
    }
  })

  afterEach(() => {
    if (originalLanguage) Object.defineProperty(window.navigator, "language", originalLanguage)
    else delete (window.navigator as any).language
    delete (globalThis as any).chrome
  })

  it("uses Japanese on first run", async () => {
    stored = {}
    const settings = await getSettings()
    expect(settings.language).toBe("ja")
    expect(settings.languagePreferenceSet).toBe(false)
  })

  it("keeps the user's explicit choice", async () => {
    stored = {
      "gemfolders-organizer-settings": { language: "en", languagePreferenceSet: true }
    }
    expect((await getSettings()).language).toBe("en")
  })

  it("treats a legacy non-English stored language as an explicit choice", async () => {
    stored = { "gemfolders-organizer-settings": { language: "de" } }
    const settings = await getSettings()
    expect(settings.language).toBe("de")
    expect(settings.languagePreferenceSet).toBe(true)
  })
})
