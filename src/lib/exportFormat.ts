// Export formatting: pure helpers (no chrome APIs). Everything produced here
// is downloaded locally; nothing is sent over the network.

import type { Folder } from "./storage"

const GEMINI_APP_URL = "https://gemini.google.com/app/"

export interface ExportedChatLink {
  /** Folder path from the exported folder down, e.g. ["Work", "Q3"]. */
  path: string[]
  title: string
  url: string
}

export const chatUrlFor = (node: Pick<Folder, "chatUrl" | "originalId" | "id">): string =>
  node.chatUrl || `${GEMINI_APP_URL}${node.originalId || node.id}`

export function findFolderById(nodes: Folder[], id: string): Folder | null {
  for (const node of nodes) {
    if (node.id === id) return node
    const found = findFolderById(node.children || [], id)
    if (found) return found
  }
  return null
}

/** Flattens a folder (and its subfolders) into chat links, in tree order. */
export function collectFolderChats(folder: Folder): ExportedChatLink[] {
  const out: ExportedChatLink[] = []
  const walk = (node: Folder, path: string[]) => {
    for (const child of node.children || []) {
      if (child.type === "chat") {
        out.push({ path, title: child.name, url: chatUrlFor(child) })
      } else {
        walk(child, [...path, child.name])
      }
    }
  }
  walk(folder, [folder.name])
  return out
}

/** Escapes characters that would break Markdown link text. */
export const escapeMarkdownText = (text: string): string =>
  text.replace(/([\\`*_[\]<>])/g, "\\$1").replace(/\s+/g, " ").trim()

const escapeMarkdownUrl = (url: string): string =>
  url.replace(/[()\s]/g, (c) => encodeURIComponent(c))

/** Markdown list of chat links, with one heading per folder level. */
export function folderToMarkdown(folder: Folder, exportedAt: Date = new Date()): string {
  const lines: string[] = [`# ${escapeMarkdownText(folder.name)}`, ""]
  lines.push(`_Exported from Gemfolders on ${exportedAt.toISOString().slice(0, 10)}_`, "")

  const walk = (node: Folder, depth: number) => {
    const chats = (node.children || []).filter((c) => c.type === "chat")
    const subfolders = (node.children || []).filter((c) => c.type === "folder")
    for (const chat of chats) {
      lines.push(`- [${escapeMarkdownText(chat.name) || "Untitled"}](${escapeMarkdownUrl(chatUrlFor(chat))})`)
    }
    if (chats.length > 0) lines.push("")
    for (const sub of subfolders) {
      const level = Math.min(depth + 1, 6)
      lines.push(`${"#".repeat(level)} ${escapeMarkdownText(sub.name)}`, "")
      walk(sub, depth + 1)
    }
  }
  walk(folder, 1)
  return `${lines.join("\n").replace(/\n{3,}/g, "\n\n").trimEnd()}\n`
}

/** RFC 4180 field quoting. Leading =,+,-,@ are prefixed to avoid spreadsheet formula injection. */
export const csvField = (value: string): string => {
  let v = value
  if (/^[=+\-@\t\r]/.test(v)) v = `'${v}`
  return /[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v
}

export function folderToCsv(folder: Folder): string {
  const rows = [["folder", "title", "url"]]
  for (const chat of collectFolderChats(folder)) {
    rows.push([chat.path.join(" / "), chat.title, chat.url])
  }
  return `${rows.map((row) => row.map(csvField).join(",")).join("\r\n")}\r\n`
}

// ─── Conversations ────────────────────────────────────────────────────

export type TurnRole = "user" | "model"

export interface ConversationTurn {
  role: TurnRole
  /** Already converted to Markdown. */
  markdown: string
}

export interface ConversationExport {
  title: string
  url: string
  turns: ConversationTurn[]
}

export interface ConversationLabels {
  user: string
  model: string
}

export function conversationToMarkdown(
  conversation: ConversationExport,
  labels: ConversationLabels = { user: "You", model: "Gemini" },
  exportedAt: Date = new Date()
): string {
  const lines = [
    `# ${escapeMarkdownText(conversation.title) || "Gemini chat"}`,
    "",
    `_${conversation.url} · exported ${exportedAt.toISOString().slice(0, 10)}_`,
    ""
  ]
  for (const turn of conversation.turns) {
    lines.push(`## ${turn.role === "user" ? labels.user : labels.model}`, "", turn.markdown.trim(), "")
  }
  return `${lines.join("\n").trimEnd()}\n`
}

/** File-system safe name (keeps letters from any script). */
export function safeFilename(name: string, fallback = "gemfolders-export"): string {
  const cleaned = name
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80)
    .replace(/[. ]+$/, "")
  return cleaned || fallback
}

// ─── HTML → Markdown ──────────────────────────────────────────────────
//
// Small converter for rendered chat messages. It works on any DOM subtree and
// depends on standard HTML tags only (never Gemini class names).

const BLOCK_TAGS = new Set([
  "P", "DIV", "SECTION", "ARTICLE", "UL", "OL", "LI", "PRE", "BLOCKQUOTE",
  "H1", "H2", "H3", "H4", "H5", "H6", "TABLE", "HR"
])

const SKIP_TAGS = new Set(["SCRIPT", "STYLE", "BUTTON", "SVG", "TEMPLATE", "NOSCRIPT"])

// Gemini UI chrome inside a turn: screen-reader-only labels ("You said") and
// the code block header that repeats the language name.
const SKIP_SELECTOR = ".cdk-visually-hidden, .code-block-decoration"

const isSkipped = (el: Element) =>
  SKIP_TAGS.has(el.tagName.toUpperCase()) || el.matches(SKIP_SELECTOR)

const inline = (node: Node): string => {
  if (node.nodeType === Node.TEXT_NODE) {
    return (node.textContent || "").replace(/\s+/g, " ")
  }
  if (!(node instanceof Element) || isSkipped(node)) return ""
  const tag = node.tagName.toUpperCase()
  const children = () => Array.from(node.childNodes).map(inline).join("")
  switch (tag) {
    case "BR":
      return "  \n"
    case "STRONG":
    case "B": {
      const c = children().trim()
      return c ? `**${c}**` : ""
    }
    case "EM":
    case "I": {
      const c = children().trim()
      return c ? `*${c}*` : ""
    }
    case "CODE":
      return `\`${(node.textContent || "").replace(/`/g, "\\`")}\``
    case "A": {
      const href = node.getAttribute("href") || ""
      const text = children().trim()
      return href && /^https?:/i.test(href) ? `[${text || href}](${escapeMarkdownUrl(href)})` : text
    }
    case "IMG": {
      const alt = node.getAttribute("alt") || "image"
      return `[${alt}]`
    }
    default:
      return BLOCK_TAGS.has(tag) ? block(node).trim() : children()
  }
}

const listItems = (list: Element, ordered: boolean, depth: number): string => {
  const items = Array.from(list.children).filter((c) => c.tagName.toUpperCase() === "LI")
  return items
    .map((li, index) => {
      const marker = ordered ? `${index + 1}.` : "-"
      const indent = "  ".repeat(depth)
      const own: string[] = []
      const nested: string[] = []
      for (const child of Array.from(li.childNodes)) {
        if (child instanceof Element && /^(UL|OL)$/i.test(child.tagName)) {
          nested.push(listItems(child, child.tagName.toUpperCase() === "OL", depth + 1))
        } else if (child instanceof Element && BLOCK_TAGS.has(child.tagName.toUpperCase())) {
          own.push(block(child).trim())
        } else {
          own.push(inline(child))
        }
      }
      const text = own.join(" ").replace(/\s+/g, " ").trim()
      return [`${indent}${marker} ${text}`, ...nested].join("\n")
    })
    .join("\n")
}

const table = (el: Element): string => {
  const rows = Array.from(el.querySelectorAll("tr")).map((tr) =>
    Array.from(tr.children).map((cell) =>
      Array.from(cell.childNodes).map(inline).join("").replace(/\|/g, "\\|").replace(/\s+/g, " ").trim()
    )
  )
  if (rows.length === 0) return ""
  const width = Math.max(...rows.map((r) => r.length))
  const pad = (r: string[]) => [...r, ...Array(width - r.length).fill("")]
  const [head, ...body] = rows.map(pad)
  return [
    `| ${head.join(" | ")} |`,
    `| ${head.map(() => "---").join(" | ")} |`,
    ...body.map((r) => `| ${r.join(" | ")} |`)
  ].join("\n")
}

const block = (el: Element): string => {
  const tag = el.tagName.toUpperCase()
  switch (tag) {
    case "H1": case "H2": case "H3": case "H4": case "H5": case "H6":
      return `${"#".repeat(Number(tag[1]))} ${Array.from(el.childNodes).map(inline).join("").trim()}\n\n`
    case "PRE": {
      const code = el.querySelector("code")
      const lang = (code?.className.match(/language-([\w+-]+)/) || [])[1] || ""
      const text = (code ?? el).textContent || ""
      return `\`\`\`${lang}\n${text.replace(/\n$/, "")}\n\`\`\`\n\n`
    }
    case "UL":
    case "OL":
      return `${listItems(el, tag === "OL", 0)}\n\n`
    case "BLOCKQUOTE":
      return `${childrenToMarkdown(el).trim().split("\n").map((l) => `> ${l}`).join("\n")}\n\n`
    case "TABLE":
      return `${table(el)}\n\n`
    case "HR":
      return "---\n\n"
    default:
      return childrenToMarkdown(el)
  }
}

function childrenToMarkdown(el: Element): string {
  let out = ""
  let paragraph = ""
  const flush = () => {
    const text = paragraph.replace(/[ \t]+/g, " ").trim()
    if (text) out += `${text}\n\n`
    paragraph = ""
  }
  for (const child of Array.from(el.childNodes)) {
    if (child instanceof Element) {
      const tag = child.tagName.toUpperCase()
      if (isSkipped(child)) continue
      if (BLOCK_TAGS.has(tag)) {
        flush()
        out += block(child)
        continue
      }
    }
    paragraph += inline(child)
  }
  flush()
  return out
}

/** Converts a rendered message subtree to Markdown. */
export function elementToMarkdown(el: Element): string {
  return childrenToMarkdown(el).replace(/\n{3,}/g, "\n\n").trim()
}
