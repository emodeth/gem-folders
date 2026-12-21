# Gems organization: design note

Status: **draft**, behind `GEMS_FOLDERS_ENABLED` (default `false`). It is a Pro feature (paywall reason `"pro feature"`).

## Goal

Let users group their Gemini Gems into folders and pin favourites, the same way Gemfolders organizes chats. Everything is stored locally, and nothing about Gems is sent to analytics.

## Gems list anchors we need

None of these are verified. They need a signed-in session, and the selectors stay `null` (`TODO(dom-samples)`) in `src/lib/geminiDom.ts` until the owner provides attribute-only samples (see `scripts/dom-discovery/README.md`).

| Key (`DOM_SELECTOR_KEYS`) | What it is | Used for |
| --- | --- | --- |
| `GEMS_LIST` | The container of the Gems list in Gemini's left sidebar (the expandable "Gems" section, when present) | Finding the list, and the breakage watcher |
| `GEM_ITEM` | One Gem row inside that list, ideally the `<a>` with the Gem's `href` | Reading the Gem's id from its link, and its display name |

Both are registered in `GEMINI_SELECTORS` and wired into `watchDomAnchor("gems_list", probeGemsListAnchor)`. While the selectors are `null`, the probe returns "nothing to check", so it can never raise a false alarm.

**Samples needed:** the outerHTML of the Gems list in the sidebar, expanded and with at least two Gems, with attributes only and text redacted. If the sidebar list is unreliable, also send the Gems manager page (`/gems/view`).

## Data model

Organization is keyed by the **Gem id taken from the URL**, never by the Gem's name, because names are user content and can change.

```ts
interface GemsOrganization {
  version: 1
  folders: { id: string; name: string; gemIds: string[] }[] // a Gem is in at most one folder
  pinned: string[]                                         // Gem ids, in pin order
  known: Record<string, { title: string; seenAt: number }> // last names seen, for the fallback
}
```

- Stored in `chrome.storage.local` under `gemfolders-gems`. It is not synced to the cloud yet; that would be a later, additive `user_gems` table following the `user_prompts` pattern.
- **Gem id:** the first path segment after `/gem/`, so `/gem/<gemId>` and `/gem/<gemId>/<chatId>` both give `<gemId>` (`extractGemIdFromHref`). This matches the `/gem/<gem>/<chat>` chat URLs the extension already handles, but it still has to be confirmed against the samples.
- Pure logic lives in `src/lib/gemsOrganization.ts` and is unit tested:
  - create, rename and delete folders
  - assign a Gem to a folder
  - pin and unpin
  - group the Gems found on the page into pinned, folders and unfiled

## Risks

1. **Unverified DOM.** We have no signed-in sample of the Gems list, so the adapter (`src/lib/geminiGems.ts`) is a stub until we do. Selectors must come from samples, not guesses.
2. **Gem URLs and ids.** Premade Gems and custom Gems may use different URL shapes, ids could change when a Gem is edited or shared, and links may be built by JavaScript rather than `href`. If ids are not stable, pins and folders become orphaned. Mitigations:
   - orphaned ids are kept, not deleted
   - they are shown under their last known name in the fallback list
   - they can be removed by the user
3. **Layout churn.** Gemini has moved the Gems section several times (top of the sidebar, inside "Explore Gems", its own page). We do not inject into Gemini's list at all in this version. Instead:
   - we only *read* it through the adapter
   - we render the organization in the extension's own sidebar tab
   - the breakage watcher reports `dom_injection_failed {component: gems_list, selector_key}` once the selectors are real

## Fallback behaviour

- **Selectors not configured (today):** the Gems tab explains that Gems can't be read yet. Saved organization is still shown from `known`.
- **Configured but list not found** (sidebar collapsed, other page): the tab shows the last known Gems from `known` and asks the user to open Gemini's sidebar. Pins and folders keep working on known ids.
- **Gem disappears** (deleted or renamed id): it stays in its folder, marked by its last known name, until the user removes it.
- **Flag off:** no tab, no watcher, no reads.
- **Free users:** they see the tab and their Gems. Creating folders, pinning and moving open the paywall (`"pro feature"`).
