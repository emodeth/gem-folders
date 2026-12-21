import {
  dictionaries,
  LANGUAGE_OPTIONS,
  translate,
  type Language,
  type TranslationKey
} from "./i18n"

// The jest transform has no JSX support; i18n.ts only needs useSettings.
jest.mock("~context/SettingsContext", () => ({ useSettings: jest.fn() }))

const en = dictionaries.en as Record<TranslationKey, string>
const englishKeys = Object.keys(en) as TranslationKey[]

const REQUIRED_COMPLETE: Language[] = ["es", "de", "tr", "pt-BR", "fr", "ja"]

const missingKeysByLanguage = () =>
  Object.fromEntries(
    (Object.keys(dictionaries) as Language[])
      .filter((language) => language !== "en")
      .map((language) => [
        language,
        englishKeys.filter((key) => dictionaries[language][key] === undefined)
      ])
  ) as Record<Language, TranslationKey[]>

const placeholders = (value: string) =>
  (value.match(/\{\{\w+\}\}/g) ?? []).sort()

describe("i18n dictionaries", () => {
  it("reports missing keys per language and requires shipped languages to be complete", () => {
    const missing = missingKeysByLanguage()
    const report = Object.entries(missing)
      .map(([language, keys]) =>
        keys.length ? `${language}: ${keys.length} missing (${keys.join(", ")})` : `${language}: complete`
      )
      .join("\n")
    console.log(`Missing translation keys vs en:\n${report}`)

    for (const language of REQUIRED_COMPLETE) {
      expect({ language, missing: missing[language] }).toEqual({ language, missing: [] })
    }
  })

  it("has no keys that English does not have", () => {
    for (const language of Object.keys(dictionaries) as Language[]) {
      const extra = Object.keys(dictionaries[language]).filter((key) => !(key in en))
      expect({ language, extra }).toEqual({ language, extra: [] })
    }
  })

  it("keeps the same {{placeholders}} as English", () => {
    // Ordinal headlines use {{count}} instead of the English-only {{ordinal}}.
    const ordinalKeys: TranslationKey[] = ["paywallHeadlineFolder", "paywallHeadlineBookmark"]
    for (const language of REQUIRED_COMPLETE) {
      for (const key of englishKeys) {
        if (ordinalKeys.includes(key)) continue
        const value = dictionaries[language][key]
        if (value === undefined) continue
        expect({ language, key, vars: placeholders(value) }).toEqual({
          language,
          key,
          vars: placeholders(en[key])
        })
      }
    }
  })

  it("lists every dictionary in the language picker", () => {
    expect(LANGUAGE_OPTIONS.map((option) => option.value).sort()).toEqual(
      (Object.keys(dictionaries) as Language[]).sort()
    )
    expect(LANGUAGE_OPTIONS.find((o) => o.value === "pt-BR")?.nativeLabel).toBe(
      "Português (Brasil)"
    )
    expect(LANGUAGE_OPTIONS.find((o) => o.value === "fr")?.nativeLabel).toBe("Français")
    expect(LANGUAGE_OPTIONS.find((o) => o.value === "ja")?.nativeLabel).toBe("日本語")
  })
})

describe("translate", () => {
  it("translates and fills variables", () => {
    expect(translate("ja", "folders")).toBe("フォルダ")
    expect(translate("fr", "showMore", { count: 3 })).toBe("Afficher 3 de plus")
    expect(translate("pt-BR", "folderCreated", { name: "Ideias" })).toBe('Pasta "Ideias" criada')
  })

  it("falls back to English for a missing key", () => {
    const ja = dictionaries.ja
    const saved = ja.folders
    delete ja.folders
    try {
      expect(translate("ja", "folders")).toBe("Folders")
    } finally {
      ja.folders = saved
    }
  })

  it("keeps intentionally empty translations", () => {
    expect(translate("tr", "signInUpgradePrefix")).toBe("")
  })
})
