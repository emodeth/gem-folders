import {
  createSelectorGemsAdapter,
  geminiGemsAdapter,
  probeGemsListAnchor,
  readGemsList
} from "./geminiGems"
import { GEMINI_SELECTORS } from "./geminiDom"
import {
  assignGem,
  createGemFolder,
  deleteGemFolder,
  emptyGemsOrganization,
  extractGemIdFromHref,
  folderOfGem,
  forgetGem,
  groupGems,
  rememberGems,
  renameGemFolder,
  sanitizeGemsOrganization,
  togglePin
} from "./gemsOrganization"

jest.mock("~lib/analytics", () => ({ track: jest.fn() }))

describe("extractGemIdFromHref", () => {
  it("takes the first segment after /gem/", () => {
    expect(extractGemIdFromHref("/gem/abc123")).toBe("abc123")
    expect(extractGemIdFromHref("https://gemini.google.com/gem/abc123/chat9?x=1")).toBe("abc123")
    expect(extractGemIdFromHref("/gem/coding%20partner")).toBe("coding partner")
  })

  it("rejects other links", () => {
    expect(extractGemIdFromHref("/app/abc")).toBeNull()
    expect(extractGemIdFromHref("/gems/view")).toBeNull()
    expect(extractGemIdFromHref("")).toBeNull()
  })
})

describe("organization operations", () => {
  const base = () => createGemFolder(createGemFolder(emptyGemsOrganization(), "f1", " Work "), "f2", "Fun")

  it("creates and renames folders, ignoring empty names", () => {
    const org = base()
    expect(org.folders.map((f) => f.name)).toEqual(["Work", "Fun"])
    expect(createGemFolder(org, "f3", "  ")).toBe(org)
    expect(renameGemFolder(org, "f2", "Play").folders[1].name).toBe("Play")
  })

  it("keeps a Gem in at most one folder", () => {
    let org = assignGem(base(), "g1", "f1")
    org = assignGem(org, "g1", "f2")
    expect(org.folders.map((f) => f.gemIds)).toEqual([[], ["g1"]])
    expect(folderOfGem(org, "g1")).toBe("f2")
    org = assignGem(org, "g1", null)
    expect(folderOfGem(org, "g1")).toBeNull()
  })

  it("toggles pins and forgets orphaned Gems everywhere", () => {
    let org = togglePin(assignGem(base(), "g1", "f1"), "g1")
    org = rememberGems(org, [{ id: "g1", title: "Coach", href: "/gem/g1" }], 5)
    expect(org.pinned).toEqual(["g1"])
    expect(togglePin(org, "g1").pinned).toEqual([])
    const forgotten = forgetGem(org, "g1")
    expect(forgotten.pinned).toEqual([])
    expect(forgotten.folders[0].gemIds).toEqual([])
    expect(forgotten.known).toEqual({})
  })

  it("deleting a folder only ungroups its Gems", () => {
    const org = deleteGemFolder(assignGem(base(), "g1", "f1"), "f1")
    expect(org.folders.map((f) => f.id)).toEqual(["f2"])
  })

  it("only rewrites known names when something changed", () => {
    const gems = [{ id: "g1", title: "Coach", href: "/gem/g1" }]
    const org = rememberGems(emptyGemsOrganization(), gems, 1)
    expect(org.known).toEqual({ g1: { title: "Coach", seenAt: 1 } })
    expect(rememberGems(org, gems, 2)).toBe(org)
    expect(rememberGems(org, [], 3)).toBe(org)
  })
})

describe("sanitizeGemsOrganization", () => {
  it("drops malformed data and duplicate folder membership", () => {
    expect(
      sanitizeGemsOrganization({
        folders: [
          { id: "f1", name: "A", gemIds: ["g1", 4, "g2"] },
          { id: "f2", name: "B", gemIds: ["g1", "g3"] },
          { id: 3, name: "bad" }
        ],
        pinned: ["g1", "g1", null],
        known: { g1: { title: "One", seenAt: 2 }, g2: { nope: true } }
      })
    ).toEqual({
      version: 1,
      folders: [
        { id: "f1", name: "A", gemIds: ["g1", "g2"] },
        { id: "f2", name: "B", gemIds: ["g3"] }
      ],
      pinned: ["g1"],
      known: { g1: { title: "One", seenAt: 2 } }
    })
    expect(sanitizeGemsOrganization("junk")).toEqual(emptyGemsOrganization())
  })
})

describe("groupGems", () => {
  it("groups live Gems and keeps organized Gems that are not visible", () => {
    let org = createGemFolder(emptyGemsOrganization(), "f1", "Work")
    org = assignGem(org, "g1", "f1")
    org = assignGem(org, "gone", "f1")
    org = togglePin(org, "g2")
    org = { ...org, known: { gone: { title: "Old Gem", seenAt: 1 } } }
    const live = [
      { id: "g1", title: "Coach", href: "/gem/g1" },
      { id: "g2", title: "Writer", href: "/gem/g2" },
      { id: "g3", title: "Chef", href: "/gem/g3" }
    ]

    const grouped = groupGems(live, org)
    expect(grouped.pinned.map((g) => g.id)).toEqual(["g2"])
    expect(grouped.folders[0].gems).toEqual([
      { id: "g1", title: "Coach", href: "/gem/g1", live: true },
      { id: "gone", title: "Old Gem", href: "/gem/gone", live: false }
    ])
    expect(grouped.unfiled.map((g) => g.id)).toEqual(["g2", "g3"])
  })
})

describe("Gems list adapter", () => {
  afterEach(() => document.body.replaceChildren())

  it("is a stub until the real selectors are verified", () => {
    expect(geminiGemsAdapter.isConfigured()).toBe(false)
    expect(GEMINI_SELECTORS.GEMS_LIST).toEqual([])
    expect(GEMINI_SELECTORS.GEM_ITEM).toEqual([])
    expect(readGemsList()).toEqual({ status: "unsupported" })
    expect(probeGemsListAnchor()).toBeNull()
  })

  it("reads Gem ids from links through a configured adapter", () => {
    // Test-only fixture selectors, NOT Gemini's.
    const adapter = createSelectorGemsAdapter({
      list: "[data-fixture=gems]",
      item: "[data-fixture=gem]"
    })
    expect(readGemsList(adapter)).toEqual({ status: "notFound" })

    document.body.innerHTML = `
      <div data-fixture="gems">
        <a data-fixture="gem" href="/gem/g1" aria-label="Coach"></a>
        <div data-fixture="gem"><a href="/gem/g2/chat"> Writer </a></div>
        <a data-fixture="gem" href="/gem/g1">dup</a>
        <a data-fixture="gem" href="/app/x">not a gem</a>
      </div>
    `
    expect(readGemsList(adapter)).toEqual({
      status: "ok",
      gems: [
        { id: "g1", title: "Coach", href: "/gem/g1" },
        { id: "g2", title: "Writer", href: "/gem/g2/chat" }
      ]
    })
  })
})
