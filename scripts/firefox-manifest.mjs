// Removes Chrome-only manifest keys from the Firefox build.
//
// Plasmo's per-target `manifest.overrides.firefox` can only add or replace
// keys (it is a shallow merge), not delete them, so this runs after
// `plasmo build --target=firefox-mv3` and before `plasmo package`.
//
// - oauth2: only used by chrome.identity.getAuthToken, which Firefox lacks.
// - externally_connectable: not supported by Firefox.
//
// Usage: node scripts/firefox-manifest.mjs build/firefox-mv3-prod/manifest.json
import { readFileSync, writeFileSync } from "node:fs"

const CHROME_ONLY_KEYS = ["oauth2", "externally_connectable"]

const path = process.argv[2]
if (!path) {
  console.error("Usage: node scripts/firefox-manifest.mjs <manifest.json>")
  process.exit(1)
}

const manifest = JSON.parse(readFileSync(path, "utf8"))
for (const key of CHROME_ONLY_KEYS) delete manifest[key]

if (!manifest.browser_specific_settings?.gecko?.id) {
  console.error("Firefox manifest is missing browser_specific_settings.gecko.id")
  process.exit(1)
}

writeFileSync(path, JSON.stringify(manifest))
console.log(`Removed ${CHROME_ONLY_KEYS.join(", ")} from ${path}`)
