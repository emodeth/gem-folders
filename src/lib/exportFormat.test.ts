import {
  chatUrlFor,
  collectFolderChats,
  conversationToMarkdown,
  csvField,
  elementToMarkdown,
  escapeMarkdownText,
  findFolderById,
  folderToCsv,
  folderToMarkdown,
  safeFilename
} from "./exportFormat"
import type { Folder } from "./storage"

const chat = (id: string, name: string, extra: Partial<Folder> = {}): Folder => ({
  id,
  name,
  type: "chat",
  children: [],
  ...extra
})
const folder = (id: string, name: string, children: Folder[]): Folder => ({
  id,
  name,
  type: "folder",
  children
})

const tree = folder("f1", "Work", [
  chat("c1", "Plan *Q3*", { chatUrl: "https://gemini.google.com/app/aaa", originalId: "aaa" }),
  folder("f2", "Research", [chat("c2", "Papers, notes", { originalId: "bbb" })]),
  chat("c3", "=SUM(A1)", { originalId: "ccc" })
])
const DATE = new Date("2026-12-21T10:00:00Z")

describe("folder chat list", () => {
  it("builds chat urls from chatUrl or the original id", () => {
    expect(chatUrlFor({ id: "x", chatUrl: "https://gemini.google.com/app/u" })).toBe(
      "https://gemini.google.com/app/u"
    )
    expect(chatUrlFor({ id: "x", originalId: "abc" })).toBe("https://gemini.google.com/app/abc")
  })

  it("finds folders anywhere in the tree", () => {
    expect(findFolderById([tree], "f2")?.name).toBe("Research")
    expect(findFolderById([tree], "nope")).toBeNull()
  })

  it("collects chats with their folder path in tree order", () => {
    expect(collectFolderChats(tree)).toEqual([
      { path: ["Work"], title: "Plan *Q3*", url: "https://gemini.google.com/app/aaa" },
      { path: ["Work", "Research"], title: "Papers, notes", url: "https://gemini.google.com/app/bbb" },
      { path: ["Work"], title: "=SUM(A1)", url: "https://gemini.google.com/app/ccc" }
    ])
  })

  it("exports Markdown with escaped titles and subfolder headings", () => {
    expect(folderToMarkdown(tree, DATE)).toBe(
      [
        "# Work",
        "",
        "_Exported from Gemfolders on 2026-12-21_",
        "",
        "- [Plan \\*Q3\\*](https://gemini.google.com/app/aaa)",
        "- [=SUM(A1)](https://gemini.google.com/app/ccc)",
        "",
        "## Research",
        "",
        "- [Papers, notes](https://gemini.google.com/app/bbb)",
        ""
      ].join("\n")
    )
  })

  it("exports CSV with quoting and formula protection", () => {
    expect(folderToCsv(tree).split("\r\n")).toEqual([
      "folder,title,url",
      "Work,Plan *Q3*,https://gemini.google.com/app/aaa",
      'Work / Research,"Papers, notes",https://gemini.google.com/app/bbb',
      "Work,'=SUM(A1),https://gemini.google.com/app/ccc",
      ""
    ])
  })

  it("quotes CSV fields only when needed", () => {
    expect(csvField("plain")).toBe("plain")
    expect(csvField('say "hi"')).toBe('"say ""hi"""')
    expect(csvField("-1")).toBe("'-1")
    expect(csvField("a\nb")).toBe('"a\nb"')
  })
})

describe("helpers", () => {
  it("escapes markdown link text", () => {
    expect(escapeMarkdownText("[a] _b_ `c`\n d")).toBe("\\[a\\] \\_b\\_ \\`c\\` d")
  })

  it("makes safe file names", () => {
    expect(safeFilename('a/b:c*?"<>|d.')).toBe("a b c d")
    expect(safeFilename("   ")).toBe("gemfolders-export")
    expect(safeFilename("Çalışma notları")).toBe("Çalışma notları")
  })
})

describe("conversationToMarkdown", () => {
  it("renders turns with labels", () => {
    const md = conversationToMarkdown(
      {
        title: "Trip ideas",
        url: "https://gemini.google.com/app/x",
        turns: [
          { role: "user", markdown: "Where to go?" },
          { role: "model", markdown: "**Lisbon**\n\n- Trams" }
        ]
      },
      { user: "You", model: "Gemini" },
      DATE
    )
    expect(md).toBe(
      [
        "# Trip ideas",
        "",
        "_https://gemini.google.com/app/x · exported 2026-12-21_",
        "",
        "## You",
        "",
        "Where to go?",
        "",
        "## Gemini",
        "",
        "**Lisbon**",
        "",
        "- Trams",
        ""
      ].join("\n")
    )
  })
})

describe("elementToMarkdown", () => {
  const md = (html: string) => {
    const div = document.createElement("div")
    div.innerHTML = html
    return elementToMarkdown(div)
  }

  it("converts common rich text", () => {
    expect(md("<p>Hello <b>bold</b> and <em>it</em> <code>x()</code></p><p>Second</p>")).toBe(
      "Hello **bold** and *it* `x()`\n\nSecond"
    )
  })

  it("converts headings, lists and nested lists", () => {
    expect(md("<h2>Title</h2><ul><li>One</li><li>Two<ol><li>A</li></ol></li></ul>")).toBe(
      "## Title\n\n- One\n- Two\n  1. A"
    )
  })

  it("keeps code blocks verbatim with their language", () => {
    expect(md('<pre><code class="language-ts">const a = 1\n  b()\n</code></pre>')).toBe(
      "```ts\nconst a = 1\n  b()\n```"
    )
  })

  it("converts links, tables and drops buttons", () => {
    expect(md('<p><a href="https://x.dev/a b">site</a><button>Copy</button></p>')).toBe(
      "[site](https://x.dev/a%20b)"
    )
    expect(md("<table><tr><th>a</th><th>b</th></tr><tr><td>1</td><td>2|3</td></tr></table>")).toBe(
      "| a | b |\n| --- | --- |\n| 1 | 2\\|3 |"
    )
  })
})
