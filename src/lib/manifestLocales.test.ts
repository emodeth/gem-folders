/**
 * @jest-environment node
 */
import { existsSync, readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"

const root = join(__dirname, "..", "..")
const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"))
const localesDir = join(root, "locales")

// Chrome _locales folder names (underscore, not hyphen).
const EXPECTED_LOCALES = ["de", "en", "es", "fr", "ja", "pt_BR", "tr"]
const ENGLISH_NAME = "Gemini Folders, Bookmarks & Search - Gemfolders: Chat Organizer"

const readMessages = (locale: string) =>
  JSON.parse(readFileSync(join(localesDir, locale, "messages.json"), "utf8")) as Record<
    string,
    { message: string }
  >

describe("localized manifest", () => {
  it("uses __MSG_ placeholders with English as the default locale", () => {
    expect(pkg.displayName).toBe("__MSG_extensionName__")
    expect(pkg.description).toBe("__MSG_extensionDescription__")
    expect(pkg.manifest.default_locale).toBe("en")
  })

  it("ships a messages.json for every supported locale", () => {
    expect(readdirSync(localesDir).sort()).toEqual(EXPECTED_LOCALES)
    expect(existsSync(join(localesDir, "ja", "messages.json"))).toBe(true)
  })

  it.each(EXPECTED_LOCALES)("%s has a store-safe name and description", (locale) => {
    const messages = readMessages(locale)
    const name = messages.extensionName?.message
    const description = messages.extensionDescription?.message
    expect(name).toBeTruthy()
    expect(description).toBeTruthy()
    expect(name.length).toBeLessThanOrEqual(75)
    expect(description.length).toBeLessThanOrEqual(132)
    expect(name).toContain("Gemini")
    expect(name).toContain("Gemfolders")
  })

  it("keeps the English name exactly", () => {
    expect(readMessages("en").extensionName.message).toBe(ENGLISH_NAME)
  })

  it("has a Japanese name and description", () => {
    const ja = readMessages("ja")
    expect(ja.extensionName.message).toMatch(/[぀-ヿ一-龯]/)
    expect(ja.extensionDescription.message).toMatch(/[぀-ヿ一-龯]/)
  })
})
