# Store screenshots

Owner-assisted tooling that produces Chrome Web Store images for every store language (`en, es, de, tr, pt-BR, fr, ja`):

| Output (in `store/screenshots/<lang>/`) | Size |
|---|---|
| `01-folders.png` … `05-pro.png` | 1280×800 |
| `promo-tile-440x280.png` (small promo tile) | 440×280 |
| `marquee-1400x560.png` (marquee) | 1400×560 |

## Why puppeteer

`puppeteer` is already a devDependency (with its own Chrome for Testing build), so no new dependency or browser download is needed. Playwright would add a second automation library and another ~150 MB of browsers for the same job. Puppeteer 24 can load an unpacked extension (`enableExtensions`), attach to the extension's service worker, and pierce the extension's shadow DOM (`>>>`). That covers everything this flow needs.

## Usage

```bash
pnpm build                 # builds build/chrome-mv3-prod
pnpm screenshots --login   # first run only: sign in to Gemini, then close the window
pnpm screenshots           # all languages
pnpm screenshots --lang=en,de
pnpm screenshots --frame-only        # re-frame existing raw shots, no Gemini
pnpm screenshots:test-frame          # framing self-test on a generated placeholder
```

### First run

The flow uses a dedicated Chromium profile in `scripts/dev-profile/` (git-ignored, because it holds your Google session). `pnpm screenshots --login` opens that profile in a plain Chromium window without the automation protocol attached, so Google's sign-in page behaves normally. Sign in to **Gemini** there, then close the window.

**Do not sign in to Gemfolders itself in this profile.** The flow writes demo folders into the extension's storage, and a signed-in extension would sync them to your account. The script refuses to run if it finds a Gemfolders session.

If you run `pnpm screenshots` before signing in, it detects that Gemini is signed out and tells you to run `--login`.

## What the flow does (per language)

1. **Demo folders.** Through the extension's service worker it writes `chrome.storage.local`:
   - `gemfolders-organizer-settings` with `language`, `languagePreferenceSet: true`, `hasSeenOnboarding: true` and `shareUsageData: false`, so screenshot runs stay out of analytics
   - neutral demo folders (Work, Research, Travel plans, Recipes, plus a "2025" subfolder), localized, each with made-up demo chats
   - demo bookmarks

   Then it reloads Gemini with `?hl=<lang>`. Seeding storage is more reliable than clicking through the create-folder dialog four times, and it never touches real chats.
2. **Add a chat.** Opens the "Add to folder" dialog from a native conversation row and captures it. The dialog lists the demo folders. It is closed without saving.
3. **Search.** Types a demo query into the organizer's search box.
4. **Bookmarks.** Shows the Bookmarks tab with the demo bookmarks.
5. **Paywall.** The demo data sits exactly at the signed-out limit (5 folders), so creating one more opens the upgrade dialog. When Gemfolders is signed out this is the sign-in upsell. Capturing the Pro paywall itself needs a free test account signed in, which this flow deliberately avoids.

Before every capture, the flow rewrites Gemini's native conversation titles to demo titles (DOM only, nothing changes in your account), hides extra rows, and blurs anything matched by `SELECTORS.gemini.personalInfo` (avatar, greeting). **Still review every image before uploading.**

After the run, the extension storage of the dev profile is restored to what it was before.

Raw captures (2560×1600) go to `scripts/screenshots/.raw/<lang>/` (git-ignored). Framing renders a small HTML page in the same Chromium: a CSS gradient background, a caption from `CAPTIONS` in `config.mjs` and the raw shot. There are no external images; the only bitmap used is `assets/icon.png` for the tile and marquee.

## When a selector breaks

All Gemini and extension selectors live in `SELECTORS` in `config.mjs`. The Gemini ones are marked `TODO(verify)`, because they could not be checked without a signed-in session. When one is not found, the step is skipped with a message like:

```
✖ search: Could not find SELECTORS.extension.searchInput (...)
```

The other steps still run, and the script exits with code 1 and lists the missing keys. Open DevTools in the headed window, find the element, update `config.mjs`, and rerun only the affected languages with `--lang=…`.

## Languages not yet in the extension

`pt-BR`, `fr` and `ja` are planned for this release but are not in `src/lib/i18n.ts` yet. Until they are, the extension UI falls back to English in those screenshots (Gemini itself and the captions are localized). Check the codes in `EXTENSION_LANGUAGE` once the dictionaries land.
