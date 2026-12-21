// Frames raw screenshots on a generated gradient background and renders the
// promo tile and marquee. Everything is drawn with HTML/CSS in the same
// Chromium that takes the screenshots: no OS wallpapers, no external images
// (the only bitmap used besides the raw screenshots is the extension's own
// assets/icon.png).
//
// Standalone self-test (generates a placeholder, frames it, deletes it):
//   node scripts/screenshots/frame.mjs --self-test

import { existsSync, mkdirSync, readFileSync, rmSync } from "node:fs"
import path from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"

import { GRADIENTS } from "./config.mjs"

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, "..", "..")
const ICON = path.join(ROOT, "assets", "icon.png")

export const SIZES = {
  screenshot: { width: 1280, height: 800 },
  tile: { width: 440, height: 280 },
  marquee: { width: 1400, height: 560 }
}

const esc = (s) =>
  String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c])

const dataUrl = (file) =>
  `data:image/png;base64,${readFileSync(file).toString("base64")}`

const iconTag = (size) =>
  existsSync(ICON)
    ? `<img src="${dataUrl(ICON)}" style="width:${size}px;height:${size}px;border-radius:${Math.round(size / 4.5)}px" />`
    : ""

const baseCss = (gradient, width, height) => `
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { width: ${width}px; height: ${height}px; overflow: hidden; }
  body {
    font-family: "Segoe UI", "Hiragino Sans", "Yu Gothic UI", "Noto Sans JP", system-ui, -apple-system, sans-serif;
    color: #fff;
    background:
      radial-gradient(circle at 15% 20%, rgba(255,255,255,.18), transparent 45%),
      radial-gradient(circle at 85% 90%, rgba(0,0,0,.20), transparent 50%),
      linear-gradient(135deg, ${gradient.join(", ")});
    -webkit-font-smoothing: antialiased;
  }
`

function screenshotHtml({ image, title, subtitle, gradient }) {
  const { width, height } = SIZES.screenshot
  return `<!doctype html><html><head><meta charset="utf-8"><style>
    ${baseCss(gradient, width, height)}
    .wrap { display:flex; flex-direction:column; align-items:center; height:100%; padding:40px 64px 0; }
    h1 { font-size:42px; font-weight:700; letter-spacing:-.5px; text-align:center; line-height:1.15; }
    p { font-size:22px; opacity:.9; margin-top:10px; text-align:center; }
    .shot { margin-top:30px; width:1040px; height:650px; border-radius:14px 14px 0 0; overflow:hidden;
            box-shadow:0 30px 80px rgba(0,0,0,.35), 0 0 0 1px rgba(255,255,255,.15); background:#fff; }
    .shot img { width:100%; height:100%; object-fit:cover; object-position:top left; display:block; }
  </style></head><body><div class="wrap">
    <h1>${esc(title)}</h1><p>${esc(subtitle)}</p>
    <div class="shot"><img src="${image}" /></div>
  </div></body></html>`
}

function tileHtml({ tagline, gradient }) {
  const { width, height } = SIZES.tile
  return `<!doctype html><html><head><meta charset="utf-8"><style>
    ${baseCss(gradient, width, height)}
    .wrap { display:flex; flex-direction:column; justify-content:center; align-items:center; height:100%; padding:24px; text-align:center; gap:14px; }
    h1 { font-size:36px; font-weight:800; letter-spacing:-.5px; }
    p { font-size:19px; opacity:.92; line-height:1.3; max-width:380px; }
  </style></head><body><div class="wrap">
    ${iconTag(72)}<h1>Gemfolders</h1><p>${esc(tagline)}</p>
  </div></body></html>`
}

function marqueeHtml({ image, title, subtitle, gradient }) {
  const { width, height } = SIZES.marquee
  return `<!doctype html><html><head><meta charset="utf-8"><style>
    ${baseCss(gradient, width, height)}
    .wrap { display:flex; align-items:center; height:100%; padding:0 0 0 80px; gap:56px; }
    .copy { flex:0 0 520px; display:flex; flex-direction:column; gap:18px; }
    .brand { display:flex; align-items:center; gap:14px; font-size:26px; font-weight:700; }
    h1 { font-size:50px; font-weight:800; line-height:1.08; letter-spacing:-1px; }
    p { font-size:22px; opacity:.92; line-height:1.4; }
    .shot { flex:1; height:440px; align-self:flex-end; border-radius:14px 0 0 0; overflow:hidden;
            box-shadow:0 30px 80px rgba(0,0,0,.35), 0 0 0 1px rgba(255,255,255,.15); background:#fff; }
    .shot img { width:1040px; height:650px; object-fit:cover; object-position:top left; display:block; }
  </style></head><body><div class="wrap">
    <div class="copy"><div class="brand">${iconTag(48)}Gemfolders</div><h1>${esc(title)}</h1><p>${esc(subtitle)}</p></div>
    ${image ? `<div class="shot"><img src="${image}" /></div>` : ""}
  </div></body></html>`
}

async function render(browser, html, { width, height }, output) {
  const page = await browser.newPage()
  try {
    await page.setViewport({ width, height, deviceScaleFactor: 1 })
    await page.setContent(html, { waitUntil: "load" })
    await page.evaluate(() => document.fonts.ready)
    mkdirSync(path.dirname(output), { recursive: true })
    await page.screenshot({ path: output, type: "png" })
  } finally {
    await page.close()
  }
  return output
}

export const gradientFor = (index) => GRADIENTS[index % GRADIENTS.length]

export function frameScreenshot(browser, { input, output, title, subtitle, index = 0 }) {
  return render(
    browser,
    screenshotHtml({ image: dataUrl(input), title, subtitle, gradient: gradientFor(index) }),
    SIZES.screenshot,
    output
  )
}

export function renderTile(browser, { output, tagline, index = 0 }) {
  return render(browser, tileHtml({ tagline, gradient: gradientFor(index) }), SIZES.tile, output)
}

export function renderMarquee(browser, { input, output, title, subtitle, index = 0 }) {
  return render(
    browser,
    marqueeHtml({ image: input ? dataUrl(input) : null, title, subtitle, gradient: gradientFor(index) }),
    SIZES.marquee,
    output
  )
}

// Reads PNG width/height from the IHDR chunk (used by the self-test).
export function pngSize(file) {
  const buf = readFileSync(file)
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) }
}

async function selfTest() {
  const { default: puppeteer } = await import("puppeteer")
  const tmp = path.join(__dirname, ".self-test")
  rmSync(tmp, { recursive: true, force: true })
  mkdirSync(tmp, { recursive: true })
  const browser = await puppeteer.launch({ headless: true })
  try {
    // 1. Generate a placeholder "raw screenshot" (a fake app window, no real data).
    const placeholder = path.join(tmp, "placeholder.png")
    const page = await browser.newPage()
    await page.setViewport({ width: 1280, height: 800, deviceScaleFactor: 2 })
    await page.setContent(`<body style="margin:0;font:20px system-ui;display:flex;height:100vh">
      <div style="width:280px;background:#f1f3f4;padding:24px">Placeholder sidebar</div>
      <div style="flex:1;display:grid;place-items:center;color:#5f6368">Placeholder screenshot</div></body>`)
    await page.screenshot({ path: placeholder })
    await page.close()

    // 2. Frame it in every output format.
    const outputs = [
      [await frameScreenshot(browser, { input: placeholder, output: path.join(tmp, "framed.png"), title: "Folders for your Gemini chats", subtitle: "Self-test caption · 日本語 · Türkçe · Français" }), SIZES.screenshot],
      [await renderTile(browser, { output: path.join(tmp, "tile.png"), tagline: "Folders, bookmarks & search for Gemini" }), SIZES.tile],
      [await renderMarquee(browser, { input: placeholder, output: path.join(tmp, "marquee.png"), title: "Organize your Gemini chats", subtitle: "Self-test" }), SIZES.marquee]
    ]
    for (const [file, expected] of outputs) {
      const actual = pngSize(file)
      if (actual.width !== expected.width || actual.height !== expected.height) {
        throw new Error(`${path.basename(file)} is ${actual.width}x${actual.height}, expected ${expected.width}x${expected.height}`)
      }
      console.log(`ok  ${path.basename(file)} ${actual.width}x${actual.height}`)
    }
    if (process.argv.includes("--keep")) {
      console.log(`Kept self-test output in ${tmp}`)
      return
    }
  } finally {
    await browser.close()
  }
  rmSync(tmp, { recursive: true, force: true })
  console.log("Framing self-test passed (placeholder deleted).")
}

if (import.meta.url === pathToFileURL(process.argv[1] || "").href && process.argv.includes("--self-test")) {
  selfTest().catch((err) => {
    console.error(err)
    process.exit(1)
  })
}
