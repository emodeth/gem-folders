import { track } from "~lib/analytics"
import type { DomComponent, DomSelectorKey } from "~lib/analyticsSchema"

const CONVERSATION_ROW_SELECTORS = [
  '[data-test-id="conversation"]',
  ".conversation",
  'a[data-test-id="conversation"][href]'
] as const

const TITLE_SELECTORS = [
  '[data-test-id="conversation-title"]',
  ".gds-label-l",
  ".conversation-title-text",
  ".conversation-title",
  "h3"
] as const

// Specific sidebar hosts, newest Gemini layout first. These are safe to use
// as-is because each one wraps the whole side navigation.
const SIDEBAR_ROOT_SELECTORS = [
  "side-navigation-content",
  "side-navigation-v2",
  '[data-test-id="side-nav"]',
  "side-navigation",
  "bard-sidenav",
  "mat-sidenav"
] as const

// Generic landmarks. Gemini renders several `role="navigation"` lists inside
// the sidebar (the first one only holds the "New chat" button), so a match
// here is only a starting point for locating the real sidebar root.
const GENERIC_NAVIGATION_SELECTOR = '[role="navigation"], nav'

const SIDEBAR_HISTORY_MARKER_SELECTOR =
  '.chat-history, infinite-scroller, [data-test-id="conversation"]'

const SCROLL_CONTAINER_SELECTORS = [
  "infinite-scroller.chat-history",
  ".chat-history-scroll-container",
  "infinite-scroller",
  '[data-test-id="conversation-list"]',
  ".conversation-list"
] as const

const ACTIONS_CONTAINER_SELECTORS = [
  ".conversation-actions-container",
  '[data-test-id="actions-menu-button"]',
  '[data-test-id="conversation-actions-menu-icon-button"]'
] as const

const CONVERSATION_MENU_TRIGGER_TEST_IDS = new Set([
  "actions-menu-button",
  "conversation-actions-menu-icon-button"
])

export const CONVERSATION_MENU_PANEL_SELECTOR =
  '.mat-mdc-menu-panel[role="menu"], gem-menu'

const NATIVE_MENU_ITEM_SELECTOR = "button.mat-mdc-menu-item, gem-menu-item"

const JSLOG_CHAT_ID_REGEX = /\["c_([^"]+)"/
const JSLOG_APP_PATH_REGEX = /\/app\/([^/?#]+)/
const JSLOG_GEM_PATH_REGEX = /\/gem\/[^/]+\/([^/?#]+)/

export const extractChatIdFromJslog = (jslog: string): string | null => {
  const result = JSLOG_CHAT_ID_REGEX.exec(jslog)
  return result ? result[1] : null
}

export const extractChatIdFromHref = (href: string): string | null => {
  if (!href) return null
  try {
    const parsed = new URL(href, globalThis.location.origin)
    const appMatch = JSLOG_APP_PATH_REGEX.exec(parsed.pathname)
    if (appMatch?.[1]) return appMatch[1]
    const gemMatch = JSLOG_GEM_PATH_REGEX.exec(parsed.pathname)
    if (gemMatch?.[1]) return gemMatch[1]
    return null
  } catch {
    return null
  }
}

const isGemLabel = (text: string | null | undefined): boolean => {
  const normalized = (text || "").trim().toLowerCase()
  return normalized === "gem" || normalized === "gems"
}

const isMeaningfulTitle = (text: string | null | undefined): boolean => {
  if (!text) return false
  const trimmed = text.trim()
  return trimmed.length >= 2 && !isGemLabel(trimmed)
}

export const getConversationRow = (element: Element): HTMLElement | null => {
  if (element.matches(CONVERSATION_ROW_SELECTORS.join(","))) {
    return element as HTMLElement
  }
  return element.closest(CONVERSATION_ROW_SELECTORS.join(",")) as HTMLElement | null
}

const getSidebarRoot = (): Element | null => {
  for (const selector of SIDEBAR_ROOT_SELECTORS) {
    const element = document.querySelector(selector)
    if (element) return element
  }

  const landmark = document.querySelector(GENERIC_NAVIGATION_SELECTOR)
  if (!landmark) return null

  // Climb from the landmark to the nearest ancestor that also contains the
  // chat history, so a small action list is never mistaken for the sidebar.
  let current: Element | null = landmark
  while (current && current !== document.body) {
    if (
      current.matches(SIDEBAR_HISTORY_MARKER_SELECTOR) ||
      current.querySelector(SIDEBAR_HISTORY_MARKER_SELECTOR)
    ) {
      return current
    }
    current = current.parentElement
  }

  return landmark
}

export const queryConversationElements = (): HTMLElement[] => {
  const sidebar = getSidebarRoot()
  const seen = new Set<Element>()
  const results: HTMLElement[] = []

  for (const selector of CONVERSATION_ROW_SELECTORS) {
    const scope = sidebar ?? document
    scope.querySelectorAll(selector).forEach((element) => {
      const row = getConversationRow(element)
      if (!row || seen.has(row)) return
      seen.add(row)
      results.push(row)
    })
  }

  return results
}

export const extractChatId = (element: Element): string | null => {
  const row = getConversationRow(element) ?? element

  const jslog =
    row.getAttribute("jslog") ||
    row.closest("[jslog]")?.getAttribute("jslog") ||
    ""
  const fromJslog = extractChatIdFromJslog(jslog)
  if (fromJslog) return fromJslog

  const link = row.querySelector(
    'a[href*="/app/"], a[href*="/gem/"]'
  ) as HTMLAnchorElement | null
  if (link?.href) {
    const fromHref = extractChatIdFromHref(link.href)
    if (fromHref) return fromHref
  }

  if (row instanceof HTMLAnchorElement && row.href) {
    return extractChatIdFromHref(row.href)
  }

  return null
}

const extractTitleFromLinkText = (link?: HTMLAnchorElement | null): string | null => {
  if (!link) return null
  const text = (link.innerText || "").trim()
  if (!text) return null

  const parts = text
    .split("\n")
    .map((part) => part.trim())
    .filter(Boolean)
    .filter((part) => !isGemLabel(part))
    .filter((part) => part.length >= 2)

  if (parts.length === 0) return null
  return parts.reduce((longest, part) => (part.length > longest.length ? part : longest), parts[0])
}

export const extractChatTitle = (element: Element): string => {
  const row = getConversationRow(element) ?? element

  for (const selector of TITLE_SELECTORS) {
    const titleElement = row.querySelector(selector)
    const title = titleElement?.textContent?.trim()
    if (title && isMeaningfulTitle(title)) {
      return title
    }
  }

  const link = row.querySelector(
    'a[href*="/app/"], a[href*="/gem/"]'
  ) as HTMLAnchorElement | null

  const ariaTitle = link?.getAttribute("aria-label")?.trim()
  if (ariaTitle && isMeaningfulTitle(ariaTitle)) {
    return ariaTitle
  }

  const linkTitle = link?.getAttribute("title")?.trim()
  if (linkTitle && isMeaningfulTitle(linkTitle)) {
    return linkTitle
  }

  const fromLinkText = extractTitleFromLinkText(link)
  if (fromLinkText && isMeaningfulTitle(fromLinkText)) {
    return fromLinkText
  }

  const label = row.querySelector(".gds-body-m, .gds-label-m, .subtitle")
  const labelText = label?.textContent?.trim()
  if (labelText && isMeaningfulTitle(labelText)) {
    return labelText
  }

  const firstLine =
    (row.textContent || "")
      .split("\n")
      .map((line) => line.trim())
      .find((line) => isMeaningfulTitle(line)) || ""

  if (firstLine) {
    return firstLine.slice(0, 120)
  }

  return "Untitled Chat"
}

export const findConversationTitleElement = (element: Element): HTMLElement | null => {
  const row = getConversationRow(element) ?? element

  for (const selector of TITLE_SELECTORS) {
    const titleElement = row.querySelector(selector)
    if (titleElement instanceof HTMLElement) {
      return titleElement
    }
  }

  const link = row.querySelector('a[href*="/app/"], a[href*="/gem/"]')
  return link instanceof HTMLElement ? link : null
}

const findScrollableElement = (root: Element): Element | null => {
  const candidates = [
    ...SCROLL_CONTAINER_SELECTORS.map((selector) => root.querySelector(selector)),
    root.querySelector('[style*="overflow"]')
  ].filter(Boolean) as Element[]

  for (const candidate of candidates) {
    if (candidate.scrollHeight > candidate.clientHeight) {
      return candidate
    }
  }

  return candidates[0] ?? null
}

export const getSidebarScrollContainer = (): Element | null => {
  const sidebar = getSidebarRoot()
  if (sidebar) {
    const scrollable = findScrollableElement(sidebar)
    if (scrollable) return scrollable
  }

  for (const selector of SCROLL_CONTAINER_SELECTORS) {
    const element = document.querySelector(selector)
    if (element) return element
  }

  const fallback = document.querySelector('[role="navigation"] [style*="overflow"]')
  return fallback
}

export const findConversationActionsContainer = (
  conversationElement: Element
): HTMLElement | null => {
  const row = getConversationRow(conversationElement) ?? conversationElement

  for (const selector of ACTIONS_CONTAINER_SELECTORS) {
    const actions = row.querySelector(selector)
    if (actions instanceof HTMLElement) {
      return actions
    }
  }

  const parentContainer = row.parentElement
  if (!parentContainer) return null

  for (const selector of ACTIONS_CONTAINER_SELECTORS) {
    const actions = parentContainer.querySelector(`:scope > ${selector}`)
    if (actions instanceof HTMLElement) {
      return actions
    }
  }

  return null
}

export const getConversationParentContainer = (conversationElement: Element): HTMLElement | null => {
  const row = getConversationRow(conversationElement) ?? conversationElement
  return row.parentElement ?? (row instanceof HTMLElement ? row : null)
}

export const isConversationElement = (element: Element): boolean => {
  return !!getConversationRow(element)
}

export const isActionsContainerElement = (element: Element): boolean => {
  return element.matches(ACTIONS_CONTAINER_SELECTORS.join(","))
}

const isVisibleElement = (element: Element): boolean => {
  const rect = element.getBoundingClientRect()
  return rect.width > 0 && rect.height > 0
}

const isGemMenu = (menuPanel: Element): boolean =>
  menuPanel.tagName.toLowerCase() === "gem-menu"

export const findMenuContent = (menuPanel: Element): HTMLElement | null => {
  if (menuPanel instanceof HTMLElement && isGemMenu(menuPanel)) {
    return menuPanel
  }

  const content = menuPanel.querySelector(".mat-mdc-menu-content")
  return content instanceof HTMLElement ? content : null
}

export const isConversationMenuPanel = (menuPanel: Element): boolean => {
  if (!(menuPanel instanceof HTMLElement)) return false
  if (!menuPanel.matches(CONVERSATION_MENU_PANEL_SELECTOR)) return false
  if (menuPanel.classList.contains("gds-mode-switch-menu")) return false
  if (menuPanel.querySelector(".bard-mode-list-button")) return false

  const menuContent = findMenuContent(menuPanel)
  if (!menuContent) return false

  const hasConversationActions = Boolean(
    menuContent.querySelector('[data-test-id="pin-button"]') ||
      menuContent.querySelector('[data-test-id="rename-button"]') ||
      menuContent.querySelector('[data-test-id="delete-button"]')
  )
  if (hasConversationActions) return true

  return Boolean(menuContent.querySelector('[data-test-id="share-button"]'))
}

export const getConversationFromActionsButton = (
  actionsButton: Element
): HTMLElement | null => {
  let current: Element | null = actionsButton

  while (current) {
    const row = getConversationRow(current)
    if (row) return row
    current = current.parentElement
  }

  return null
}

export const closeNativeConversationMenu = (): void => {
  const backdrop = document.querySelector(
    ".cdk-overlay-backdrop.cdk-overlay-backdrop-showing"
  )
  if (backdrop instanceof HTMLElement) {
    backdrop.click()
    return
  }

  document.dispatchEvent(
    new KeyboardEvent("keydown", {
      key: "Escape",
      code: "Escape",
      bubbles: true,
      cancelable: true
    })
  )
}

export const findNativeMenuPanel = (): HTMLElement | null => {
  const panels = document.querySelectorAll<HTMLElement>(
    CONVERSATION_MENU_PANEL_SELECTOR
  )

  for (let index = panels.length - 1; index >= 0; index--) {
    const panel = panels[index]
    if (!isVisibleElement(panel)) continue
    if (isConversationMenuPanel(panel)) return panel
  }

  return null
}

export const findNativeMenuItems = (menuPanel: Element): HTMLElement[] => {
  const menuContent = findMenuContent(menuPanel) ?? menuPanel
  const directChildren = Array.from(menuContent.children).filter(
    (node): node is HTMLElement =>
      node instanceof HTMLElement &&
      (node.tagName.toLowerCase() === "gem-menu-item" ||
        node.classList.contains("mat-mdc-menu-item"))
  )

  const nested = Array.from(
    menuContent.querySelectorAll<HTMLElement>(NATIVE_MENU_ITEM_SELECTOR)
  )

  const seen = new Set<HTMLElement>()
  const results: HTMLElement[] = []

  for (const item of [...directChildren, ...nested]) {
    if (seen.has(item)) continue
    if (item.dataset.gemfoldersMenuItem) continue
    seen.add(item)
    results.push(item)
  }

  return results
}

export const findTemplateMenuItem = (
  menuPanel: Element,
  excluded: string[] = []
): HTMLElement | null => {
  const items = findNativeMenuItems(menuPanel)
  return (
    items.find(
      (item) => !excluded.some((className) => item.classList.contains(className))
    ) ?? null
  )
}

export const isConversationMenuTrigger = (element: Element): boolean => {
  const testId = element.getAttribute("data-test-id") || ""
  if (CONVERSATION_MENU_TRIGGER_TEST_IDS.has(testId)) return true

  return Boolean(
    element.closest(".conversation-actions-container") &&
      element.matches('[aria-haspopup="menu"], button')
  )
}

const NOTEBOOK_SECTION_SELECTORS = [
  '[data-test-id="notebooks-expandable-section"]',
  'expandable-section[storagekey="notebooks"]',
  '[data-test-id="notebooks-section"]',
  '[data-test-id="notebooks-list"]',
  '[data-test-id="notebook-list"]',
  '[data-test-id="notebooks"]',
  ".notebooks-section",
  ".notebook-list"
] as const

const RECENTS_SECTION_SELECTORS = [
  '[data-test-id="chats-expandable-section"]',
  'expandable-section[storagekey="chats"]',
  ".chat-history-list",
  '[data-test-id="conversation-list"]',
  '[data-test-id="recent-conversations"]',
  '[data-test-id*="recent"]'
] as const

// Last-resort anchors, used only when no recents/notebooks section exists.
// The history block sits inside the sidebar scroller, below the top action
// lists, so inserting before it keeps the widget in the scrollable area. The
// scroller itself can carry the `chat-history` class too, hence the `:not`.
const CHAT_HISTORY_FALLBACK_SELECTORS = [
  ".chat-history:not(infinite-scroller)",
  "infinite-scroller.chat-history"
] as const

const RECENTS_SECTION_WRAPPER_SELECTOR =
  '[data-test-id="chats-expandable-section"], expandable-section[storagekey="chats"]'

const NOTEBOOK_LINK_SELECTOR =
  'a[href*="/notebook"], a[href*="notebooklm"], [data-test-id*="notebook"]'

const NOTEBOOK_ITEM_SELECTOR =
  'gem-nav-list-item, [role="listitem"], li'

const containsNotebookMarkers = (element: Element): boolean => {
  return element.querySelector(NOTEBOOK_LINK_SELECTOR) !== null
}

const containsRecentsMarkers = (element: Element): boolean => {
  for (const selector of RECENTS_SECTION_SELECTORS) {
    if (element.matches(selector) || element.querySelector(selector)) {
      return true
    }
  }

  return element.querySelector('[data-test-id="conversation"], .conversation') !== null
}

const findNotebookSectionAncestor = (
  element: Element,
  sidebar: Element,
  maxDepth = 10
): Element | null => {
  const notebookItem = element.closest(NOTEBOOK_ITEM_SELECTOR)
  if (notebookItem && notebookItem !== sidebar && sidebar.contains(notebookItem)) {
    return notebookItem
  }

  let current: Element | null = element.parentElement

  for (let depth = 0; depth < maxDepth && current && sidebar.contains(current); depth++) {
    if (
      current !== sidebar &&
      containsNotebookMarkers(current) &&
      !containsRecentsMarkers(current)
    ) {
      // The nearest matching ancestor is the notebook row/list. Walking all
      // the way up can select the sidebar's main layout (including its footer),
      // which puts the widget below the account section after route changes.
      return current
    }
    current = current.parentElement
  }

  return null
}

export const findNotebooksSectionContainer = (): Element | null => {
  const sidebar = getSidebarRoot()
  if (!sidebar) return null

  for (const selector of NOTEBOOK_SECTION_SELECTORS) {
    const section = sidebar.querySelector(selector)
    if (section) return section
  }

  const notebookLinks = sidebar.querySelectorAll('a[href*="/notebook"], a[href*="notebooklm"]')
  if (notebookLinks.length > 0) {
    const section = findNotebookSectionAncestor(
      notebookLinks[notebookLinks.length - 1],
      sidebar
    )
    if (section) return section
  }

  const notebookMarker = sidebar.querySelector(NOTEBOOK_LINK_SELECTOR)
  if (notebookMarker) {
    const section = findNotebookSectionAncestor(notebookMarker, sidebar)
    if (section) return section
  }

  for (const selector of RECENTS_SECTION_SELECTORS) {
    const recentsSection = sidebar.querySelector(selector)
    const previousSection = recentsSection?.previousElementSibling
    if (previousSection && containsNotebookMarkers(previousSection)) {
      return previousSection
    }
  }

  return null
}

export const findRecentsSectionContainer = (): Element | null => {
  const sidebar = getSidebarRoot()
  if (!sidebar) return null

  for (const selector of RECENTS_SECTION_SELECTORS) {
    const section = sidebar.querySelector(selector)
    if (section) {
      // `.chat-history-list` lives inside the expandable Recents content.
      // Anchor to the outer section so the widget is its sibling, not its
      // first list item.
      return section.closest(RECENTS_SECTION_WRAPPER_SELECTOR) ?? section
    }
  }

  return null
}

export type FolderWidgetInjectionPoint = {
  element: Element
  position: "before" | "after"
}

export const findFolderWidgetInjectionPoint = (): FolderWidgetInjectionPoint | null => {
  // The beginning of recents is the most stable boundary: it naturally keeps
  // folders after notebooks without depending on notebook wrapper depth.
  const recentsSection = findRecentsSectionContainer()
  if (recentsSection) {
    return { element: recentsSection, position: "before" }
  }

  const notebooksSection = findNotebooksSectionContainer()
  if (notebooksSection) {
    return { element: notebooksSection, position: "after" }
  }

  const sidebar = getSidebarRoot()
  if (!sidebar) return null

  for (const selector of CHAT_HISTORY_FALLBACK_SELECTORS) {
    const history = sidebar.querySelector(selector)
    if (history) {
      return { element: history, position: "before" }
    }
  }

  return null
}

export const waitForConversationElements = (
  timeoutMs = 3000,
  pollIntervalMs = 100
): Promise<HTMLElement[]> => {
  const existing = queryConversationElements()
  if (existing.length > 0) {
    return Promise.resolve(existing)
  }

  return new Promise((resolve) => {
    const deadline = Date.now() + timeoutMs
    let observer: MutationObserver | null = null

    const finish = () => {
      observer?.disconnect()
      resolve(queryConversationElements())
    }

    const check = () => {
      const conversations = queryConversationElements()
      if (conversations.length > 0 || Date.now() >= deadline) {
        finish()
        return true
      }
      return false
    }

    if (check()) return

    observer = new MutationObserver(() => {
      check()
    })

    const sidebar = getSidebarRoot()
    observer.observe(sidebar ?? document.body, {
      childList: true,
      subtree: true
    })

    const interval = setInterval(() => {
      if (check()) {
        clearInterval(interval)
      }
    }, pollIntervalMs)
  })
}

// ---------------------------------------------------------------------------
// DOM breakage alarm
//
// Every Gemini anchor we depend on has a stable UPPER_SNAKE name. Only that
// name is ever reported: never the selector string, never page text.
// ---------------------------------------------------------------------------

// --- Prompt box ------------------------------------------------------------
//
// VERIFIED (2026-12, signed-out Gemini, new layout with atomic class names):
// the prompt input is a contenteditable textbox (with an aria-label) inside the
// main form. Class names are generated, so never rely on them here.
export const PROMPT_INPUT_SELECTOR =
  'main form [contenteditable="true"][role="textbox"]'

/** Gemini's prompt box, or null when the page has none (e.g. settings). */
export const findPromptInput = (
  root: ParentNode = document
): HTMLElement | null => {
  const element = root.querySelector(PROMPT_INPUT_SELECTOR)
  return element instanceof HTMLElement ? element : null
}

/** True when `node` is the prompt box or inside it. */
export const isInsidePromptInput = (node: EventTarget | null): boolean => {
  if (!(node instanceof Node)) return false
  const element = node instanceof Element ? node : node.parentElement
  return Boolean(element?.closest(PROMPT_INPUT_SELECTOR))
}

// --- Conversation (open chat) ---------------------------------------------
//
// TODO(dom-samples): NOT VERIFIED. Reading the open chat needs a signed-in
// session, which we could not inspect. These stay null until the owner
// provides attribute-only DOM samples (see scripts/dom-discovery/README.md):
// the conversation container, one user turn and one model turn. While null,
// chat export reports "unsupported" and the breakage watcher stays inert.
export const CONVERSATION_CONTAINER_SELECTOR: string | null = null
export const USER_TURN_SELECTOR: string | null = null
export const MODEL_TURN_SELECTOR: string | null = null

// --- Gems list (sidebar) ---------------------------------------------------
//
// TODO(dom-samples): NOT VERIFIED (needs a signed-in session). The Gems list
// container in the left sidebar and one Gem row (ideally its <a href="/gem/…">).
// While null, Gems organization reads nothing and its watcher stays inert.
// See docs/GEMS_ORGANIZATION.md.
export const GEMS_LIST_SELECTOR: string | null = null
export const GEM_ITEM_SELECTOR: string | null = null

const configured = (selector: string | null): readonly string[] =>
  selector ? [selector] : []

export const GEMINI_SELECTORS = {
  GEMS_LIST: configured(GEMS_LIST_SELECTOR),
  GEM_ITEM: configured(GEM_ITEM_SELECTOR),
  CONVERSATION_CONTAINER: configured(CONVERSATION_CONTAINER_SELECTOR),
  USER_TURN: configured(USER_TURN_SELECTOR),
  MODEL_TURN: configured(MODEL_TURN_SELECTOR),
  SIDE_NAV: SIDEBAR_ROOT_SELECTORS,
  CONVERSATIONS_LIST: RECENTS_SECTION_SELECTORS,
  CONVERSATION_ITEM: CONVERSATION_ROW_SELECTORS,
  CHAT_ACTIONS_MENU: ACTIONS_CONTAINER_SELECTORS,
  CONVERSATION_MENU_PANEL: [CONVERSATION_MENU_PANEL_SELECTOR],
  PROMPT_INPUT: [PROMPT_INPUT_SELECTOR]
} as const satisfies Partial<Record<DomSelectorKey, readonly string[]>>

/** How long after the Gemini app has loaded an anchor may stay missing. */
export const DOM_ANCHOR_TIMEOUT_MS = 10_000
const DOM_ANCHOR_POLL_MS = 500

/** How long a clicked conversation menu may take to appear. */
export const NATIVE_MENU_TIMEOUT_MS = 3_000
export const NATIVE_MENU_POLL_MS = 100

/** Window event fired (once per component) when an anchor is missing. */
export const DOM_BREAKAGE_EVENT = "gemfolders-dom-breakage"

/**
 * Returns the key of the missing anchor, or null when everything the
 * component needs is present (or there is nothing to check yet).
 */
export type DomAnchorProbe = () => DomSelectorKey | null

const reportedComponents = new Set<DomComponent>()

/** Reports a missing anchor at most once per component per page session. */
export const reportDomInjectionFailure = (
  component: DomComponent,
  selectorKey: DomSelectorKey
): boolean => {
  if (reportedComponents.has(component)) return false
  reportedComponents.add(component)

  try {
    track("dom_injection_failed", { component, selector_key: selectorKey })
  } catch {
    // Analytics must never break the page.
  }

  try {
    globalThis.dispatchEvent?.(
      new CustomEvent(DOM_BREAKAGE_EVENT, { detail: { component } })
    )
  } catch {
    // ignore
  }

  return true
}

/** Test helper: forget which components were already reported. */
export const resetDomInjectionReports = () => {
  reportedComponents.clear()
}

const runProbe = (probe: DomAnchorProbe): DomSelectorKey | null | undefined => {
  try {
    return probe()
  } catch {
    // A probe that throws tells us nothing; never let it crash a watcher.
    return undefined
  }
}

const whenAppLoaded = (callback: () => void): (() => void) => {
  if (typeof document === "undefined" || document.readyState === "complete") {
    callback()
    return () => undefined
  }
  const onLoad = () => callback()
  globalThis.addEventListener("load", onLoad, { once: true })
  return () => globalThis.removeEventListener("load", onLoad)
}

/**
 * Watches one anchor. If the probe has not succeeded once within
 * `timeoutMs` after the app has loaded, a single `dom_injection_failed`
 * event is sent for the component. Returns a function that stops watching.
 * Never throws.
 */
export const watchDomAnchor = (
  component: DomComponent,
  probe: DomAnchorProbe,
  timeoutMs = DOM_ANCHOR_TIMEOUT_MS,
  pollMs = DOM_ANCHOR_POLL_MS
): (() => void) => {
  let interval: ReturnType<typeof setInterval> | null = null
  let timeout: ReturnType<typeof setTimeout> | null = null
  let stopped = false

  const stop = () => {
    stopped = true
    if (interval !== null) clearInterval(interval)
    if (timeout !== null) clearTimeout(timeout)
    interval = null
    timeout = null
  }

  const start = () => {
    if (stopped) return
    if (reportedComponents.has(component)) {
      stop()
      return
    }

    interval = setInterval(() => {
      if (runProbe(probe) === null) stop()
    }, pollMs)

    timeout = setTimeout(() => {
      const missing = runProbe(probe)
      stop()
      if (missing) reportDomInjectionFailure(component, missing)
    }, timeoutMs)
  }

  let cancelLoadWait: () => void = () => undefined
  try {
    cancelLoadWait = whenAppLoaded(start)
  } catch {
    // never crash the caller
  }

  return () => {
    cancelLoadWait()
    stop()
  }
}

// --- Probes ---------------------------------------------------------------

/** The folder widget needs the sidebar and a recents/notebooks boundary. */
export const probeFolderWidgetAnchor: DomAnchorProbe = () => {
  if (!getSidebarRoot()) return "SIDE_NAV"
  return findFolderWidgetInjectionPoint() ? null : "CONVERSATIONS_LIST"
}

/** The conversation list (recents section or chat history block). */
export const probeConversationListAnchor: DomAnchorProbe = () => {
  const sidebar = getSidebarRoot()
  if (!sidebar) return "SIDE_NAV"
  if (findRecentsSectionContainer()) return null
  if (queryConversationElements().length > 0) return null
  for (const selector of CHAT_HISTORY_FALLBACK_SELECTORS) {
    if (sidebar.querySelector(selector)) return null
  }
  return "CONVERSATIONS_LIST"
}

/**
 * Sidebar action buttons need each conversation row's native actions
 * container. With no rows (e.g. a brand-new account) there is nothing to
 * check, so this stays healthy instead of raising a false alarm.
 */
export const probeSidebarActionsAnchor: DomAnchorProbe = () => {
  const rows = queryConversationElements()
  if (rows.length === 0) return null
  return rows.some((row) => findConversationActionsContainer(row))
    ? null
    : "CHAT_ACTIONS_MENU"
}

/** After a conversation menu trigger is clicked, the menu panel must open. */
export const probeConversationMenuPanel: DomAnchorProbe = () =>
  findNativeMenuPanel() ? null : "CONVERSATION_MENU_PANEL"

// Pages that always show a prompt box: the home page, a chat, or a Gem chat.
const PROMPT_PAGE_PATH = /^\/(?:$|app(?:\/|$)|gem\/)/

/**
 * The prompt library needs the prompt box. Pages without one (settings, Gems
 * manager...) have nothing to check, so they never raise a false alarm.
 */
export const probePromptBoxAnchor: DomAnchorProbe = () => {
  const path = globalThis.location?.pathname ?? ""
  if (!PROMPT_PAGE_PATH.test(path)) return null
  return findPromptInput() ? null : "PROMPT_INPUT"
}
