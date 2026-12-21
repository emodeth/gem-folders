// Reads the Gems list from Gemini's sidebar through a small adapter, so the
// (unverified) selectors can be swapped without touching the organization
// logic. See docs/GEMS_ORGANIZATION.md.

import { GEM_ITEM_SELECTOR, GEMS_LIST_SELECTOR, type DomAnchorProbe } from "./geminiDom"
import { extractGemIdFromHref, type GemRef } from "./gemsOrganization"

export interface GemsListSelectors {
  list: string | null
  item: string | null
}

export interface GemsListAdapter {
  /** False while the selectors are unverified stubs. */
  isConfigured(): boolean
  findList(root: ParentNode): Element | null
  readGems(list: Element): GemRef[]
}

const titleOf = (el: Element): string =>
  (el.getAttribute("aria-label") || el.getAttribute("title") || el.textContent || "")
    .replace(/\s+/g, " ")
    .trim()

export const createSelectorGemsAdapter = (selectors: GemsListSelectors): GemsListAdapter => {
  const isConfigured = () => Boolean(selectors.list && selectors.item)
  return {
    isConfigured,
    findList: (root) => (isConfigured() ? root.querySelector(selectors.list as string) : null),
    readGems: (list) => {
      if (!isConfigured()) return []
      const seen = new Set<string>()
      const gems: GemRef[] = []
      for (const item of Array.from(list.querySelectorAll(selectors.item as string))) {
        const link = item instanceof HTMLAnchorElement ? item : item.querySelector("a[href]")
        const href = link?.getAttribute("href") || ""
        const id = extractGemIdFromHref(href)
        if (!id || seen.has(id)) continue
        seen.add(id)
        gems.push({ id, title: titleOf(item) || id, href })
      }
      return gems
    }
  }
}

export const geminiGemsAdapter = createSelectorGemsAdapter({
  list: GEMS_LIST_SELECTOR,
  item: GEM_ITEM_SELECTOR
})

export type ReadGemsResult =
  | { status: "ok"; gems: GemRef[] }
  | { status: "unsupported" } // selectors not verified yet
  | { status: "notFound" } // list not on screen (collapsed sidebar, other page)

export function readGemsList(
  adapter: GemsListAdapter = geminiGemsAdapter,
  root: ParentNode = document
): ReadGemsResult {
  if (!adapter.isConfigured()) return { status: "unsupported" }
  const list = adapter.findList(root)
  if (!list) return { status: "notFound" }
  return { status: "ok", gems: adapter.readGems(list) }
}

/**
 * Breakage probe for the Gems list. Inert while the selectors are stubs.
 * Once configured, a missing list or a list without readable Gem links is
 * reported. Users without Gems may lack the section entirely, which is why
 * this is only wired up behind GEMS_FOLDERS_ENABLED.
 */
export const probeGemsListAnchor: DomAnchorProbe = () => {
  const adapter = geminiGemsAdapter
  if (!adapter.isConfigured()) return null
  const list = adapter.findList(document)
  if (!list) return "GEMS_LIST"
  return adapter.readGems(list).length > 0 ? null : "GEM_ITEM"
}
