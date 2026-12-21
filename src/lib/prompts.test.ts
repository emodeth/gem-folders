import {
  addPrompt,
  formatPromptShortcut,
  isPromptPickerShortcut,
  isPromptTextEmpty,
  isSlashTrigger,
  listPromptFolders,
  moveSelection,
  normalizePromptInput,
  promptPreview,
  removePrompt,
  sanitizePrompts,
  searchPrompts,
  updatePrompt,
  type SavedPrompt
} from "./prompts"

const make = (id: string, title: string, text: string, updatedAt: number, folder?: string): SavedPrompt => ({
  id,
  title,
  text,
  createdAt: 1,
  updatedAt,
  ...(folder ? { folder } : {})
})

const key = (overrides: Partial<KeyboardEventInit> & { key: string }) => ({
  ctrlKey: false,
  metaKey: false,
  shiftKey: false,
  altKey: false,
  ...overrides
})

describe("normalizePromptInput", () => {
  it("trims and keeps an optional folder", () => {
    expect(normalizePromptInput({ title: "  Hi ", text: "Body  \n", folder: " Work " })).toEqual({
      ok: true,
      value: { title: "Hi", text: "Body", folder: "Work" }
    })
  })

  it("drops an empty folder", () => {
    const result = normalizePromptInput({ title: "Hi", text: "Body", folder: "  " })
    expect(result).toEqual({ ok: true, value: { title: "Hi", text: "Body" } })
  })

  it("requires a title and text", () => {
    expect(normalizePromptInput({ title: " ", text: "x" })).toEqual({ ok: false, error: "titleRequired" })
    expect(normalizePromptInput({ title: "x", text: " \n " })).toEqual({ ok: false, error: "textRequired" })
  })

  it("clamps very long titles", () => {
    const result = normalizePromptInput({ title: "a".repeat(500), text: "x" })
    expect(result.ok && result.value.title.length).toBe(120)
  })
})

describe("CRUD helpers", () => {
  it("adds new prompts first, updates and removes by id", () => {
    let list = addPrompt([], { title: "A", text: "a" }, "1", 10)
    list = addPrompt(list, { title: "B", text: "b", folder: "F" }, "2", 20)
    expect(list.map((p) => p.id)).toEqual(["2", "1"])
    expect(list[0]).toEqual({ id: "2", title: "B", text: "b", folder: "F", createdAt: 20, updatedAt: 20 })

    list = updatePrompt(list, "2", { title: "B2", text: "b2" }, 30)
    expect(list[0]).toEqual({ id: "2", title: "B2", text: "b2", createdAt: 20, updatedAt: 30 })
    expect(list[1].updatedAt).toBe(10)

    expect(removePrompt(list, "1").map((p) => p.id)).toEqual(["2"])
  })
})

describe("sanitizePrompts", () => {
  it("drops malformed and duplicate entries", () => {
    expect(sanitizePrompts(null)).toEqual([])
    expect(
      sanitizePrompts([
        { id: "1", title: "A", text: "a", createdAt: 1, updatedAt: 2, folder: "F" },
        { id: "1", title: "dup", text: "x" },
        { id: "", title: "no id", text: "x" },
        { id: "3", title: 5, text: "x" },
        "junk",
        { id: "4", title: "B", text: "b", folder: "  " }
      ])
    ).toEqual([
      { id: "1", title: "A", text: "a", createdAt: 1, updatedAt: 2, folder: "F" },
      { id: "4", title: "B", text: "b", createdAt: 0, updatedAt: 0 }
    ])
  })
})

describe("listPromptFolders", () => {
  it("returns distinct folders case-insensitively, sorted", () => {
    const prompts = [
      make("1", "a", "a", 1, "writing"),
      make("2", "b", "b", 1, "Code"),
      make("3", "c", "c", 1, "Writing"),
      make("4", "d", "d", 1)
    ]
    expect(listPromptFolders(prompts)).toEqual(["Code", "writing"])
  })
})

describe("searchPrompts", () => {
  const prompts = [
    make("1", "Summarize article", "Give me a summary", 1, "Reading"),
    make("2", "Code review", "Review this code for bugs", 3, "Dev"),
    make("3", "Email reply", "Write a polite reply to summarize", 2)
  ]

  it("returns everything by recency for an empty query", () => {
    expect(searchPrompts(prompts, "  ").map((p) => p.id)).toEqual(["2", "3", "1"])
  })

  it("ranks title matches above text matches", () => {
    expect(searchPrompts(prompts, "summar").map((p) => p.id)).toEqual(["1", "3"])
  })

  it("requires every term to match", () => {
    expect(searchPrompts(prompts, "review bugs").map((p) => p.id)).toEqual(["2"])
    expect(searchPrompts(prompts, "review nothing")).toEqual([])
  })

  it("matches folders", () => {
    expect(searchPrompts(prompts, "dev").map((p) => p.id)).toEqual(["2"])
  })
})

describe("moveSelection", () => {
  it("wraps in both directions", () => {
    expect(moveSelection(0, -1, 3)).toBe(2)
    expect(moveSelection(2, 1, 3)).toBe(0)
    expect(moveSelection(1, 1, 3)).toBe(2)
    expect(moveSelection(4, 1, 0)).toBe(0)
  })
})

describe("promptPreview", () => {
  it("flattens whitespace and truncates", () => {
    expect(promptPreview("a\n\n b")).toBe("a b")
    expect(promptPreview("x".repeat(20), 10)).toBe(`${"x".repeat(9)}…`)
  })
})

describe("picker triggers", () => {
  it("detects Ctrl/Cmd+Shift+P only", () => {
    expect(isPromptPickerShortcut(key({ key: "P", ctrlKey: true, shiftKey: true }))).toBe(true)
    expect(isPromptPickerShortcut(key({ key: "p", metaKey: true, shiftKey: true }))).toBe(true)
    expect(isPromptPickerShortcut(key({ key: "p", ctrlKey: true }))).toBe(false)
    expect(isPromptPickerShortcut(key({ key: "p", ctrlKey: true, shiftKey: true, altKey: true }))).toBe(false)
  })

  it("opens on / only in an empty box", () => {
    expect(isSlashTrigger(key({ key: "/" }), "")).toBe(true)
    expect(isSlashTrigger(key({ key: "/" }), "\n​")).toBe(true)
    expect(isSlashTrigger(key({ key: "/" }), "hello")).toBe(false)
    expect(isSlashTrigger(key({ key: "/", ctrlKey: true }), "")).toBe(false)
    expect(isSlashTrigger(key({ key: "a" }), "")).toBe(false)
  })

  it("treats whitespace-only text as empty", () => {
    expect(isPromptTextEmpty(undefined)).toBe(true)
    expect(isPromptTextEmpty(" \n")).toBe(true)
    expect(isPromptTextEmpty("x")).toBe(false)
  })

  it("formats the shortcut per platform", () => {
    expect(formatPromptShortcut(true)).toBe("⌘⇧P")
    expect(formatPromptShortcut(false)).toBe("Ctrl+Shift+P")
  })
})
