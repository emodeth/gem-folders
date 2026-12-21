#!/usr/bin/env node
// Dumps attribute-only DOM samples from Gemini using a persistent, headed
// Chromium profile stored in scripts/dev-profile/ (gitignored).
//
// Privacy: every text node is removed, and attribute values that can hold
// user content (labels, titles, links, ids in jslog...) are redacted before
// anything is written to disk. Nothing is sent anywhere.
//
//   node scripts/dom-discovery/dump.mjs --login
//   node scripts/dom-discovery/dump.mjs [--url <url>] [--name <label>] [--selector <css>] [--channel chrome]
//
// See scripts/dom-discovery/README.md.

import { mkdir, writeFile } from "node:fs/promises"
import path from "node:path"
import readline from "node:readline/promises"
import { fileURLToPath } from "node:url"

import puppeteer from "puppeteer"

const here = path.dirname(fileURLToPath(import.meta.url))
const profileDir = path.resolve(here, "..", "dev-profile")
const outDir = path.join(profileDir, "dom-samples")

const args = process.argv.slice(2)
const flag = (name) => args.includes(`--${name}`)
const option = (name, fallback) => {
  const index = args.indexOf(`--${name}`)
  return index >= 0 && args[index + 1] ? args[index + 1] : fallback
}

const login = flag("login")
const url = option("url", "https://gemini.google.com/app")
const name = option("name", "sample")
const selector = option("selector", "body")
const channel = option("channel", undefined) // e.g. "chrome" to use installed Chrome

const ask = async (question) => {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout })
  await rl.question(question)
  rl.close()
}

const browser = await puppeteer.launch({
  headless: false,
  userDataDir: profileDir,
  defaultViewport: null,
  ...(channel ? { channel } : {})
})

try {
  const [page] = await browser.pages()
  await page.goto(login ? "https://gemini.google.com/" : url, { waitUntil: "domcontentloaded" })

  if (login) {
    await ask("Sign in to Gemini in the opened window, then press Enter here to close it... ")
    process.exit(0)
  }

  await ask(
    "Open the state you want to sample (a chat with a few turns, the Gems list...),\n" +
      "then press Enter here to dump it... "
  )

  const html = await page.evaluate((rootSelector) => {
    const KEEP_SIBLINGS = 3
    // Attribute values that may contain user content or ids.
    const REDACT = new Set([
      "aria-label", "aria-description", "aria-valuetext", "aria-placeholder",
      "title", "alt", "placeholder", "value", "content", "label",
      "jslog", "data-tooltip", "mattooltip", "srcdoc", "download", "name"
    ])
    const URL_ATTRS = new Set(["href", "src", "action", "poster", "srcset", "xlink:href"])
    const DROP_TAGS = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE", "IFRAME", "LINK", "META"])

    const redactUrl = (value) => {
      try {
        const u = new URL(value, location.origin)
        const pathShape = u.pathname
          .split("/")
          .map((part, i) => (i === 0 || /^(app|gem|gems|view|edit|u|chat|c|share)$/.test(part) ? part : ":id"))
          .join("/")
        return `${u.origin === location.origin ? "" : u.origin}${pathShape}${u.search ? "?…" : ""}${u.hash ? "#…" : ""}`
      } catch {
        return "[redacted]"
      }
    }

    const signature = (el) => `${el.tagName}|${el.getAttribute("class") || ""}`

    const clean = (node) => {
      for (const child of Array.from(node.childNodes)) {
        if (child.nodeType === Node.TEXT_NODE || child.nodeType === Node.COMMENT_NODE) {
          child.remove()
          continue
        }
        if (child.nodeType !== Node.ELEMENT_NODE) {
          child.remove()
          continue
        }
        if (DROP_TAGS.has(child.tagName)) {
          child.remove()
          continue
        }
        if (child.tagName === "svg" || child.tagName === "SVG") {
          child.replaceChildren()
        }
        for (const attr of Array.from(child.attributes)) {
          const n = attr.name.toLowerCase()
          if (n === "style" || n === "d" || n.startsWith("on")) child.removeAttribute(attr.name)
          else if (URL_ATTRS.has(n)) child.setAttribute(attr.name, redactUrl(attr.value))
          else if (REDACT.has(n) && attr.value) child.setAttribute(attr.name, "[redacted]")
          else if (attr.value.length > 200) child.setAttribute(attr.name, "[long]")
        }
        clean(child)
      }
      // Keep only a few siblings with the same tag+class (e.g. 3 turns, 3 gems).
      const counts = new Map()
      for (const child of Array.from(node.children)) {
        const key = signature(child)
        const seen = (counts.get(key) || 0) + 1
        counts.set(key, seen)
        if (seen > KEEP_SIBLINGS) child.remove()
      }
    }

    const roots = Array.from(document.querySelectorAll(rootSelector))
    return roots
      .map((root) => {
        const copy = root.cloneNode(true)
        // Shadow roots are not cloned; note where they are.
        clean(copy)
        return copy.outerHTML
      })
      .join("\n\n<!-- next match -->\n\n")
  }, selector)

  await mkdir(outDir, { recursive: true })
  const stamp = new Date().toISOString().replace(/[:.]/g, "-")
  const file = path.join(outDir, `${name}-${stamp}.html`)
  await writeFile(file, `<!-- ${selector} @ ${new URL(url).pathname.replace(/\/[^/]+$/, "/:id")} -->\n${html}\n`)
  console.log(`Wrote ${path.relative(process.cwd(), file)}`)
  console.log("Review the file before sharing it. It should contain tags and attributes only.")
} finally {
  await browser.close()
}
