#!/usr/bin/env node
// Owner-assisted Chrome Web Store screenshot flow. See README.md next to this file.
//
//   pnpm build && pnpm screenshots                 all languages
//   pnpm screenshots --lang=en,de                  some languages
//   pnpm screenshots --login                       open the dev profile to sign in to Gemini
//   pnpm screenshots --frame-only                  re-frame existing raw shots, no Gemini
//
// Uses puppeteer (already a devDependency) to drive a headed Chromium with a
// persistent profile in scripts/dev-profile/ and the built extension from
// build/chrome-mv3-prod.

import { spawn } from "node:child_process"
import { existsSync, mkdirSync, readdirSync } from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

import puppeteer from "puppeteer"

import { CAPTIONS, DEMO, EXTENSION_LANGUAGE, SELECTORS, STORE_LANGUAGES } from "./config.mjs"
import { frameScreenshot, renderMarquee, renderTile } from "./frame.mjs"

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, "..", "..")
const EXT_DIR = path.join(ROOT, "build", "chrome-mv3-prod")
const PROFILE_DIR = path.join(ROOT, "scripts", "dev-profile")
const RAW_DIR = path.join(__dirname, ".raw")
const OUT_DIR = path.join(ROOT, "store", "screenshots")
const GEMINI_URL = "https://gemini.google.com/app"

const SETTINGS_KEY = "gemfolders-organizer-settings"
const FOLDERS_KEY = "gemfolders-folders"
const BOOKMARKS_KEY = "gemfolders-bookmarks"
const SESSION_KEY = "gemfolders-user"

// Shots in store order. `caption` is a key into CAPTIONS[lang].
const SHOTS = [
  { file: "01-folders.png", caption: "folders" },
  { file: "02-add-chat.png", caption: "addChat" },
  { file: "03-search.png", caption: "search" },
  { file: "04-bookmarks.png", caption: "bookmarks" },
  { file: "05-pro.png", caption: "pro" }
]

// ---------------------------------------------------------------------------
// CLI

const argv = process.argv.slice(2)
const flag = (name) => argv.includes(`--${name}`)
const option = (name) => argv.find((a) => a.startsWith(`--${name}=`))?.split("=")[1]

const languages = (option("lang")?.split(",") ?? STORE_LANGUAGES).map((l) => l.trim())
for (const lang of languages) {
  if (!STORE_LANGUAGES.includes(lang)) {
    fail(`Unknown language "${lang}". Use one of: ${STORE_LANGUAGES.join(", ")}`)
  }
}

class SelectorError extends Error {
  constructor(key, selector) {
    super(
      `Could not find SELECTORS.${key} (${selector}).\n` +
        `      Gemini or the extension UI may have changed. Open DevTools in the browser window,\n` +
        `      find the element and update SELECTORS.${key} in scripts/screenshots/config.mjs.`
    )
    this.key = key
  }
}

function fail(message, code = 1) {
  console.error(`\n✖ ${message}\n`)
  process.exit(code)
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// ---------------------------------------------------------------------------
// Browser and extension plumbing

function checkBuild() {
  if (!existsSync(path.join(EXT_DIR, "manifest.json"))) {
    fail(`No built extension in ${path.relative(ROOT, EXT_DIR)}. Run "pnpm build" first.`)
  }
}

// First-run helper: opens the dev profile in a plain Chromium window (no
// DevTools protocol attached, so Google's sign-in page treats it like a normal
// browser). The owner signs in to Gemini, closes the window and reruns.
function openLoginWindow() {
  checkBuild()
  mkdirSync(PROFILE_DIR, { recursive: true })
  const child = spawn(
    puppeteer.executablePath(),
    [`--user-data-dir=${PROFILE_DIR}`, `--load-extension=${EXT_DIR}`, "--no-first-run", GEMINI_URL],
    { detached: true, stdio: "ignore" }
  )
  child.unref()
  console.log(
    [
      "",
      "A Chromium window opened with the screenshot profile (scripts/dev-profile/).",
      "  1. Sign in to Gemini with your Google account.",
      "  2. Do NOT sign in to Gemfolders itself in this profile (demo data would sync to your account).",
      "  3. Close the window, then run: pnpm screenshots",
      ""
    ].join("\n")
  )
}

async function launch() {
  mkdirSync(PROFILE_DIR, { recursive: true })
  return puppeteer.launch({
    headless: false,
    pipe: true,
    userDataDir: PROFILE_DIR,
    enableExtensions: [EXT_DIR],
    defaultViewport: null,
    ignoreDefaultArgs: ["--enable-automation"],
    args: ["--window-size=1300,900", "--disable-blink-features=AutomationControlled", "--no-first-run"]
  })
}

async function getServiceWorker(browser) {
  const isOurs = (t) =>
    t.type() === "service_worker" && t.url().startsWith("chrome-extension://")
  let target = browser.targets().find(isOurs)
  if (!target) {
    try {
      target = await browser.waitForTarget(isOurs, { timeout: 20_000 })
    } catch {
      fail(
        "The extension's service worker did not start. Check that build/chrome-mv3-prod loads\n" +
          "  in chrome://extensions without errors (Developer mode → Load unpacked)."
      )
    }
  }
  const worker = await target.worker()
  if (!worker) fail("Could not attach to the extension's service worker.")
  return worker
}

const storage = {
  get: (worker, keys) => worker.evaluate((k) => chrome.storage.local.get(k), keys),
  set: (worker, items) => worker.evaluate((i) => chrome.storage.local.set(i), items),
  replaceAll: (worker, items) =>
    worker.evaluate(async (i) => {
      await chrome.storage.local.clear()
      await chrome.storage.local.set(i)
    }, items)
}

async function find(page, key, selector, timeout = 10_000) {
  try {
    const handle = await page.waitForSelector(selector, { timeout, visible: true })
    if (!handle) throw new Error("not found")
    return handle
  } catch {
    throw new SelectorError(key, selector)
  }
}

// ---------------------------------------------------------------------------
// Gemini session checks and privacy masking

async function ensureSignedIn(page) {
  await page.goto(GEMINI_URL, { waitUntil: "domcontentloaded" })
  const signedIn = await Promise.race([
    page.waitForSelector(SELECTORS.gemini.signedIn, { timeout: 30_000 }).then(() => true),
    page.waitForSelector(SELECTORS.gemini.signedOut, { timeout: 30_000 }).then(() => false)
  ]).catch(() => null)

  if (signedIn === true && !page.url().includes("accounts.google.com")) return

  const reason =
    signedIn === null
      ? "Could not tell whether Gemini is signed in (neither SELECTORS.gemini.signedIn nor\n" +
        "  SELECTORS.gemini.signedOut matched). If you are signed in, update SELECTORS.gemini.signedIn\n" +
        "  in scripts/screenshots/config.mjs."
      : "Gemini is not signed in in the screenshot profile."
  fail(
    `${reason}\n\n  First run? Sign in once:\n` +
      "    pnpm screenshots --login\n" +
      "  then sign in to Gemini in the window that opens, close it and run pnpm screenshots again.",
    2
  )
}

// Rewrites the native conversation titles to demo titles and hides the rest,
// and blurs anything listed in SELECTORS.gemini.personalInfo. DOM-only and
// cosmetic: nothing is renamed in the owner's Gemini account.
async function maskPersonalData(page, demoTitles) {
  await page.evaluate(
    ({ rowSel, titleSel, personal, titles }) => {
      document.querySelectorAll(rowSel).forEach((row, i) => {
        if (i >= titles.length) {
          row.style.setProperty("display", "none", "important")
          return
        }
        const title = row.querySelector(titleSel)
        if (title) title.textContent = titles[i]
        else row.style.setProperty("display", "none", "important")
      })
      for (const sel of personal) {
        document.querySelectorAll(sel).forEach((el) => {
          el.style.setProperty("filter", "blur(8px)", "important")
        })
      }
    },
    {
      rowSel: SELECTORS.gemini.conversationRow,
      titleSel: SELECTORS.gemini.conversationTitle,
      personal: SELECTORS.gemini.personalInfo,
      titles: demoTitles
    }
  )
}

// ---------------------------------------------------------------------------
// Demo data

function buildDemoData(lang) {
  const demo = DEMO[lang]
  let n = 0
  const id = (prefix) => `gf-demo-${prefix}-${++n}`
  const chatUrl = () => `https://gemini.google.com/app/demo${String(n).padStart(10, "0")}`
  const chat = (title) => {
    const chatId = id("chat")
    return { id: chatId, name: title, type: "chat", children: [], chatUrl: chatUrl(), originalId: chatId }
  }
  const colors = ["#3f51b5", "#009688", "#ff9800", "#e91e63"]

  // 4 top-level folders + one "2025" subfolder = 5 folders, which is the
  // signed-out limit, so creating one more opens the paywall in step 5.
  const folders = demo.folders.map((name, i) => {
    const chats = demo.chats[i].map(chat)
    const children =
      i === 0
        ? [{ id: id("folder"), name: "2025", type: "folder", color: colors[i], children: [chats[0]] }, ...chats.slice(1)]
        : chats
    return { id: id("folder"), name, type: "folder", color: colors[i], children }
  })

  const allChats = folders.flatMap(function walk(f) {
    return f.type === "chat" ? [f] : f.children.flatMap(walk)
  })
  const bookmarks = demo.bookmarks.map((title, i) => {
    const match = allChats.find((c) => c.name === title)
    return { id: id("bookmark"), title, url: match?.chatUrl ?? chatUrl(), bookmarkedAt: Date.now() - i * 3_600_000 }
  })

  return { folders, bookmarks, titles: demo.chats.flat() }
}

async function seed(worker, lang) {
  const { folders, bookmarks } = buildDemoData(lang)
  const current = (await storage.get(worker, [SETTINGS_KEY]))[SETTINGS_KEY] || {}
  await storage.set(worker, {
    [SETTINGS_KEY]: {
      ...current,
      language: EXTENSION_LANGUAGE[lang],
      languagePreferenceSet: true,
      hasSeenOnboarding: true,
      openOnStartup: false,
      // Keep screenshot runs out of the product analytics.
      shareUsageData: false
    },
    [FOLDERS_KEY]: folders,
    [BOOKMARKS_KEY]: bookmarks
  })
}

// ---------------------------------------------------------------------------
// Flow

async function openGemini(page, lang) {
  await page.goto(`${GEMINI_URL}?hl=${lang}`, { waitUntil: "domcontentloaded" })
  await page.waitForSelector(SELECTORS.gemini.signedIn, { timeout: 30_000 }).catch(() => {})
  await sleep(2500) // let the content script inject
}

async function openOrganizer(page) {
  const button = await find(page, "extension.openOrganizer", SELECTORS.extension.openOrganizer)
  await button.click()
  await sleep(800)
}

async function selectTab(page, index, name) {
  await find(page, "extension.tabButtons", SELECTORS.extension.tabButtons)
  const tabs = await page.$$(SELECTORS.extension.tabButtons)
  if (!tabs[index]) throw new SelectorError(`extension.tabButtons (${name} tab, index ${index})`, SELECTORS.extension.tabButtons)
  await tabs[index].click()
  await sleep(500)
}

async function closeModal(page) {
  await page.keyboard.press("Escape")
  await sleep(400)
}

async function captureLanguage(page, worker, lang) {
  const { titles } = buildDemoData(lang)
  const rawDir = path.join(RAW_DIR, lang)
  mkdirSync(rawDir, { recursive: true })
  const missing = []

  const shot = async (file) => {
    await maskPersonalData(page, titles)
    await sleep(300)
    await page.screenshot({ path: path.join(rawDir, file) })
    console.log(`    ✓ ${file}`)
  }

  const step = async (label, fn) => {
    try {
      await fn()
    } catch (err) {
      if (!(err instanceof SelectorError)) throw err
      console.warn(`    ✖ ${label}: ${err.message}`)
      missing.push(err.key)
      await closeModal(page).catch(() => {})
    }
  }

  console.log(`\n[${lang}]`)
  // 1. Create neutral demo folders (seeded through the service worker, see README).
  await seed(worker, lang)
  await openGemini(page, lang)

  await step("folders", async () => {
    await openOrganizer(page)
    await selectTab(page, 0, "folders")
    await shot(SHOTS[0].file)
  })

  // 2. Add a chat: open the "Add to folder" dialog from a (masked) native row.
  //    The dialog lists the demo folders; it is closed without saving so no
  //    real chat ID is ever stored.
  await step("add chat", async () => {
    await maskPersonalData(page, titles)
    const button = await page
      .waitForSelector(SELECTORS.extension.addToFolderButton, { timeout: 10_000 })
      .catch(() => null)
    if (!button) throw new SelectorError("extension.addToFolderButton", SELECTORS.extension.addToFolderButton)
    await button.evaluate((el) => el.click()) // hidden until hover, so click via DOM
    await find(page, "extension.modalOverlay", SELECTORS.extension.modalOverlay)
    await shot(SHOTS[1].file)
    await closeModal(page)
  })

  // 3. Search.
  await step("search", async () => {
    await selectTab(page, 0, "folders")
    const input = await find(page, "extension.searchInput", SELECTORS.extension.searchInput)
    await input.click({ count: 3 })
    await input.type(DEMO[lang].search, { delay: 40 })
    await sleep(600)
    await shot(SHOTS[2].file)
    await input.click({ count: 3 })
    await page.keyboard.press("Backspace")
  })

  // 4. Bookmarks.
  await step("bookmarks", async () => {
    await selectTab(page, 1, "bookmarks")
    await shot(SHOTS[3].file)
  })

  // 5. Paywall: the demo data is already at the signed-out folder limit, so
  //    creating one more folder opens the upgrade dialog.
  await step("paywall", async () => {
    await selectTab(page, 0, "folders")
    const create = await find(page, "extension.createFolderButton", SELECTORS.extension.createFolderButton)
    await create.click()
    await sleep(500)
    const input = await page.$(SELECTORS.extension.modalInput)
    if (input) {
      await input.type(DEMO[lang].extraFolder, { delay: 30 })
      await page.keyboard.press("Enter")
    }
    await find(page, "extension.modalOverlay", SELECTORS.extension.modalOverlay)
    await sleep(800)
    await shot(SHOTS[4].file)
    await closeModal(page)
  })

  return missing
}

// ---------------------------------------------------------------------------
// Framing

async function frameLanguage(browser, lang, langIndex) {
  const rawDir = path.join(RAW_DIR, lang)
  const outDir = path.join(OUT_DIR, lang)
  mkdirSync(outDir, { recursive: true })
  const raw = existsSync(rawDir) ? new Set(readdirSync(rawDir)) : new Set()
  const captions = CAPTIONS[lang]

  for (const [i, s] of SHOTS.entries()) {
    if (!raw.has(s.file)) continue
    const [title, subtitle] = captions[s.caption]
    await frameScreenshot(browser, {
      input: path.join(rawDir, s.file),
      output: path.join(outDir, s.file),
      title,
      subtitle,
      index: i
    })
  }
  await renderTile(browser, {
    output: path.join(outDir, "promo-tile-440x280.png"),
    tagline: captions.tile,
    index: langIndex
  })
  const hero = raw.has(SHOTS[0].file) ? path.join(rawDir, SHOTS[0].file) : null
  await renderMarquee(browser, {
    input: hero,
    output: path.join(outDir, "marquee-1400x560.png"),
    title: captions.marquee[0],
    subtitle: captions.marquee[1],
    index: langIndex
  })
  console.log(`  framed → ${path.relative(ROOT, outDir)}`)
}

// ---------------------------------------------------------------------------
// Main

async function main() {
  if (flag("login")) return openLoginWindow()

  if (flag("frame-only")) {
    const browser = await puppeteer.launch({ headless: true })
    try {
      for (const [i, lang] of languages.entries()) await frameLanguage(browser, lang, i)
    } finally {
      await browser.close()
    }
    return
  }

  checkBuild()
  const browser = await launch()
  let worker
  let backup
  const missingByLang = {}
  try {
    worker = await getServiceWorker(browser)

    const existing = await storage.get(worker, null)
    if (existing[SESSION_KEY]) {
      fail(
        "Gemfolders is signed in to an account in the screenshot profile. Demo folders would sync\n" +
          "  to that account. Sign out in the extension (Account tab) in this profile and rerun.",
        3
      )
    }
    backup = existing

    const page = (await browser.pages())[0] ?? (await browser.newPage())
    await page.setViewport({ width: 1280, height: 800, deviceScaleFactor: 2 })
    await ensureSignedIn(page)

    for (const lang of languages) {
      const missing = await captureLanguage(page, worker, lang)
      if (missing.length) missingByLang[lang] = missing
    }

    console.log("\nFraming…")
    for (const [i, lang] of languages.entries()) await frameLanguage(browser, lang, i)
  } finally {
    if (worker && backup) {
      await storage.replaceAll(worker, backup).catch((err) =>
        console.warn(`Could not restore the extension storage of the dev profile: ${err.message}`)
      )
    }
    await browser.close()
  }

  const langsWithMissing = Object.keys(missingByLang)
  if (langsWithMissing.length) {
    console.warn("\nSome shots were skipped because a selector was not found:")
    for (const lang of langsWithMissing) console.warn(`  ${lang}: ${[...new Set(missingByLang[lang])].join(", ")}`)
    console.warn("Fix them in scripts/screenshots/config.mjs and rerun (--lang=… to limit the run).")
    process.exitCode = 1
  }
  console.log(`\nDone. Review every image in ${path.relative(ROOT, OUT_DIR)} for personal data before uploading.`)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
