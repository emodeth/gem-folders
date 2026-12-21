import { PAYWALL_ENABLED } from "./featureFlags"
import {
  extractChatId,
  extractChatTitle,
  findConversationActionsContainer,
  findConversationTitleElement,
  findNativeMenuPanel,
  NATIVE_MENU_POLL_MS,
  NATIVE_MENU_TIMEOUT_MS,
  probeConversationListAnchor,
  probeConversationMenuPanel,
  probeSidebarActionsAnchor,
  queryConversationElements,
  watchDomAnchor
} from "./geminiDom"
import {
  ADD_TO_FOLDER_MENU_LABEL,
  getBookmarkMenuIconSvg,
  getBookmarkMenuLabel,
  getFolderMenuIconSvg
} from "./lucideMenuIcons"
import { DEFAULT_SETTINGS, getSettings, type Settings } from "./settings"
import {
  addBookmark,
  getBookmarks,
  getChatFolderColor,
  getFolders,
  isChatInAnyFolder,
  removeBookmark,
  type BookmarkedChat,
  type Folder
} from "./storage"
import { supabase } from "./supabase"
import { hasActiveAccess } from "../types/subscription"

const ACTIONS_WRAPPER_CLASS = "gemfolders-sidebar-actions"
const BOOKMARK_BUTTON_CLASS = "gemfolders-organizer-bookmark-btn"
const FOLDER_BUTTON_CLASS = "gemfolders-organizer-folder-btn"
const ACTIONS_HOST_CLASS = "gemfolders-sidebar-actions-host"
const NATIVE_ACTION_BUTTON_CLASS = "gemfolders-native-actions-menu"
const TITLE_CLASS = "gemfolders-organizer-title-modified"
const TITLE_WRAPPER_ATTRIBUTE = "data-gemfolders-title-wrapper"
const TITLE_ACTION_GAP = 6
const MARKER_CLASS = "gemfolders-chat-marker"
const MARKERS_ACTIVE_CLASS = "gemfolders-chat-markers-active"
const STYLE_ID = "gemfolders-organizer-settings-styles"
const NATIVE_ACTION_BUTTON_SELECTOR =
  '[data-test-id="actions-menu-button"], [data-test-id="conversation-actions-menu-icon-button"], [aria-haspopup="menu"]'

const NOT_LOGGED_IN_MAX_BOOKMARKS = 5
const FREE_TIER_MAX_BOOKMARKS = 10
const USER_ACCESS_CACHE_TTL = 5 * 60 * 1000

let bookmarksCache: BookmarkedChat[] = []
let foldersCache: Folder[] = []
let settingsCache: Settings = DEFAULT_SETTINGS
let isLoggedIn = false
let userAccessCache: { isPro: boolean; checkedAt: number } | null = null
let observer: MutationObserver | null = null
let rowResizeObserver: ResizeObserver | null = null
let injectionFrame: number | null = null
let isSetup = false
let openNativeMenuButton: HTMLElement | null = null
let nativeMenuWasOpen = false

const checkLoginStatus = async (): Promise<boolean> => {
  try {
    const {
      data: { session }
    } = await supabase.auth.getSession()
    return Boolean(session?.user)
  } catch {
    return false
  }
}

const checkUserProStatus = async (): Promise<boolean> => {
  if (
    userAccessCache &&
    Date.now() - userAccessCache.checkedAt < USER_ACCESS_CACHE_TTL
  ) {
    return userAccessCache.isPro
  }

  try {
    const {
      data: { session }
    } = await supabase.auth.getSession()

    if (!session?.user) {
      userAccessCache = { isPro: false, checkedAt: Date.now() }
      return false
    }

    const { data: userAccess } = await supabase
      .from("user_access")
      .select("access_status, current_period_end")
      .eq("user_id", session.user.id)
      .single()

    // Lifetime, or any unexpired period (paid subscription or 7-day trial).
    const isPro = hasActiveAccess(userAccess)

    userAccessCache = { isPro: Boolean(isPro), checkedAt: Date.now() }
    return Boolean(isPro)
  } catch {
    return true
  }
}

const isBookmarked = (chatId: string): boolean =>
  bookmarksCache.some((bookmark) => bookmark.id === chatId)

const canAddBookmark = (): { allowed: boolean; reason?: string } => {
  if (!PAYWALL_ENABLED || userAccessCache?.isPro) return { allowed: true }

  const maxBookmarks = isLoggedIn
    ? FREE_TIER_MAX_BOOKMARKS
    : NOT_LOGGED_IN_MAX_BOOKMARKS

  if (bookmarksCache.length >= maxBookmarks) {
    return { allowed: false, reason: isLoggedIn ? "bookmark limit" : "sign-in" }
  }

  return { allowed: true }
}

const injectStyles = () => {
  document.getElementById(STYLE_ID)?.remove()

  const style = document.createElement("style")
  style.id = STYLE_ID
  style.textContent = `
    body {
      --gemfolders-action-hover-bg: rgba(255, 255, 255, 0.1);
      --gemfolders-action-focus-ring: rgba(255, 255, 255, 0.28);
      --gemfolders-folder-hover: #e3e3e3;
    }

    body.light-theme {
      --gemfolders-action-hover-bg: rgba(0, 0, 0, 0.08);
      --gemfolders-action-focus-ring: rgba(0, 0, 0, 0.24);
      --gemfolders-folder-hover: #0000008c;
    }

    gem-nav-list-item[data-test-id="conversation"] {
      position: relative;
    }

    .${ACTIONS_WRAPPER_CLASS} {
      display: contents !important;
    }

    gem-nav-list-item[data-test-id="conversation"]:hover .${ACTIONS_HOST_CLASS},
    gem-nav-list-item[data-test-id="conversation"]:hover .${NATIVE_ACTION_BUTTON_CLASS} {
      opacity: 1 !important;
      pointer-events: auto !important;
      visibility: visible !important;
    }

    /* Hover actions sit in fixed slots left of Gemini's own 24px menu button
       (which occupies the row's last 30px): folder, then bookmark. They only
       exist while the row is hovered, so the row is empty at rest. */
    .${ACTIONS_WRAPPER_CLASS} button {
      align-items: center;
      background: transparent;
      border: 0;
      border-radius: 50%;
      color: inherit;
      cursor: pointer;
      display: none !important;
      height: 24px;
      justify-content: center;
      margin: 0;
      padding: 0;
      position: absolute;
      top: 50%;
      transition-property: background-color, color, scale;
      transition-duration: 140ms;
      transition-timing-function: cubic-bezier(0.2, 0, 0, 1);
      translate: 0 -50%;
      width: 24px;
      z-index: 3;
    }

    .${FOLDER_BUTTON_CLASS} {
      inset-inline-end: 58px;
      right: 58px;
    }

    .${BOOKMARK_BUTTON_CLASS},
    .${ACTIONS_WRAPPER_CLASS} .${FOLDER_BUTTON_CLASS}:only-child {
      inset-inline-end: 32px;
      right: 32px;
    }

    gem-nav-list-item[data-test-id="conversation"]:hover .${ACTIONS_WRAPPER_CLASS} button,
    .${ACTIONS_WRAPPER_CLASS} button:focus-visible {
      display: inline-flex !important;
    }

    .${ACTIONS_WRAPPER_CLASS} button:hover,
    .${ACTIONS_WRAPPER_CLASS} button:focus-visible {
      background-color: var(--gemfolders-action-hover-bg);
      color: inherit;
      outline: none;
    }

    .${FOLDER_BUTTON_CLASS}:hover,
    .${FOLDER_BUTTON_CLASS}:focus-visible {
      color: var(--gemfolders-folder-hover);
    }

    .${ACTIONS_WRAPPER_CLASS} button:focus-visible {
      box-shadow: 0 0 0 2px var(--gemfolders-action-focus-ring);
    }

    .${ACTIONS_WRAPPER_CLASS} button:active {
      scale: 0.96;
    }

    .${ACTIONS_WRAPPER_CLASS} svg {
      display: block;
      height: 16px;
      pointer-events: none;
      width: 16px;
    }

    .${TITLE_CLASS} {
      min-width: 0;
      overflow: hidden !important;
      text-overflow: ellipsis !important;
      white-space: nowrap !important;
    }

    gem-nav-list-item[data-test-id="conversation"]:hover .${TITLE_CLASS} {
      display: inline-block;
      max-width: var(--gemfolders-title-max-width, calc(100% - 64px)) !important;
      vertical-align: bottom;
    }

    /* State markers. Gemini leaves only 8px left of a title, so while any
       visible chat carries a marker every chat row gets the same wider inset;
       titles stay aligned with each other and the marker gets real room.
       Dot = in a folder (folder colour), ring = bookmarked, ring around a dot =
       both. */
    body.${MARKERS_ACTIVE_CLASS} gem-nav-list-item[data-test-id="conversation"] > a,
    body.${MARKERS_ACTIVE_CLASS} a[data-test-id="conversation"] {
      padding-left: 24px !important;
    }

    .${MARKER_CLASS} {
      --gemfolders-marker-color: currentColor;
      box-sizing: border-box;
      display: none;
      height: 10px;
      left: 7px;
      margin-top: -5px;
      pointer-events: none;
      position: absolute;
      top: 50%;
      width: 10px;
      z-index: 2;
    }

    body.${MARKERS_ACTIVE_CLASS} .${MARKER_CLASS}[data-folder="true"],
    body.${MARKERS_ACTIVE_CLASS} .${MARKER_CLASS}[data-bookmark="true"] {
      display: block;
    }

    .${MARKER_CLASS}::before,
    .${MARKER_CLASS}::after {
      border-radius: 50%;
      box-sizing: border-box;
      content: "";
      position: absolute;
    }

    /* folder dot */
    .${MARKER_CLASS}[data-folder="true"]::after {
      background: color-mix(in srgb, var(--gemfolders-marker-color) 85%, currentColor);
      inset: 2px;
    }

    /* bookmark ring: neutral on its own, folder-coloured around a dot */
    .${MARKER_CLASS}[data-bookmark="true"]::before {
      border: 1.5px solid color-mix(in srgb, currentColor 55%, transparent);
      inset: 0;
    }

    .${MARKER_CLASS}[data-bookmark="true"][data-folder="true"]::before {
      border-color: color-mix(in srgb, var(--gemfolders-marker-color) 85%, currentColor);
    }

    .${MARKER_CLASS}[data-bookmark="true"][data-folder="true"]::after {
      inset: 3px;
    }

  `
  document.head.appendChild(style)
}

const refreshBookmarkButton = (button: HTMLButtonElement, chatId: string) => {
  const bookmarked = isBookmarked(chatId)
  const label = getBookmarkMenuLabel(bookmarked)
  button.innerHTML = getBookmarkMenuIconSvg(bookmarked)
  button.title = label
  button.setAttribute("aria-label", label)
  button.setAttribute("aria-pressed", String(bookmarked))
  button.dataset.active = String(bookmarked)
}

const refreshFolderButton = (button: HTMLButtonElement, chatId: string) => {
  const inFolder = isChatInAnyFolder(foldersCache, chatId)
  const label = inFolder ? "Manage folders" : ADD_TO_FOLDER_MENU_LABEL
  button.innerHTML = getFolderMenuIconSvg(inFolder)
  button.title = label
  button.setAttribute("aria-label", label)
  button.dataset.active = String(inFolder)
}

const refreshAllButtons = () => {
  document
    .querySelectorAll<HTMLElement>(`.${MARKER_CLASS}`)
    .forEach((marker) => {
      if (marker.dataset.chatId) refreshMarker(marker, marker.dataset.chatId)
    })
  syncMarkerInset()

  document
    .querySelectorAll<HTMLButtonElement>(`.${BOOKMARK_BUTTON_CLASS}`)
    .forEach((button) => {
      if (button.dataset.chatId) {
        refreshBookmarkButton(button, button.dataset.chatId)
      }
    })

  document
    .querySelectorAll<HTMLButtonElement>(`.${FOLDER_BUTTON_CLASS}`)
    .forEach((button) => {
      if (button.dataset.chatId) {
        refreshFolderButton(button, button.dataset.chatId)
      }
    })
}

const createBookmarkButton = (
  chatId: string,
  chatTitle: string
): HTMLButtonElement => {
  const button = document.createElement("button")
  button.type = "button"
  button.className = BOOKMARK_BUTTON_CLASS
  button.dataset.chatId = chatId
  refreshBookmarkButton(button, chatId)

  button.addEventListener("click", (event) => {
    event.preventDefault()
    event.stopPropagation()

    if (isBookmarked(chatId)) {
      removeBookmark(chatId)
        .then((bookmarks) => {
          bookmarksCache = bookmarks
          refreshAllButtons()
          globalThis.dispatchEvent(
            new CustomEvent("gemfolders-bookmark-changed", {
              detail: { chatId, isBookmarked: false, action: "removed" }
            })
          )
        })
        .catch((error) => {
          console.error("[Gemini Folders] Failed to remove bookmark:", error)
          refreshBookmarkButton(button, chatId)
        })
      return
    }

    const { allowed, reason } = canAddBookmark()
    if (!allowed) {
      globalThis.dispatchEvent(
        new CustomEvent("gemfolders-show-paywall", { detail: { reason } })
      )
      return
    }

    addBookmark({
      id: chatId,
      title: chatTitle,
      url: `https://gemini.google.com/app/${chatId}`
    })
      .then((bookmarks) => {
        bookmarksCache = bookmarks
        refreshAllButtons()
        globalThis.dispatchEvent(
          new CustomEvent("gemfolders-bookmark-changed", {
            detail: { chatId, isBookmarked: true, action: "added" }
          })
        )
        checkUserProStatus()
      })
      .catch((error) => {
        console.error("[Gemini Folders] Failed to add bookmark:", error)
        refreshBookmarkButton(button, chatId)
      })
  })

  return button
}

const createFolderButton = (
  chatId: string,
  chatTitle: string
): HTMLButtonElement => {
  const button = document.createElement("button")
  button.type = "button"
  button.className = FOLDER_BUTTON_CLASS
  button.dataset.chatId = chatId
  refreshFolderButton(button, chatId)

  button.addEventListener("click", (event) => {
    event.preventDefault()
    event.stopPropagation()
    globalThis.dispatchEvent(
      new CustomEvent("gemfolders-add-to-folder", {
        detail: {
          chatId,
          chatTitle,
          chatUrl: `https://gemini.google.com/app/${chatId}`
        }
      })
    )
  })

  return button
}

let stopNativeMenuWatch: (() => void) | null = null

// A click on Gemini's three-dot button should open its conversation menu.
// If it never shows up, the menu markup has likely changed.
const watchNativeMenuOpening = () => {
  stopNativeMenuWatch?.()
  stopNativeMenuWatch = watchDomAnchor(
    "native_menu",
    probeConversationMenuPanel,
    NATIVE_MENU_TIMEOUT_MS,
    NATIVE_MENU_POLL_MS
  )
}

const trackNativeMenuButton = (button: HTMLElement) => {
  if (button.dataset.gemfoldersMenuFocusHandler) return
  button.dataset.gemfoldersMenuFocusHandler = "true"

  button.addEventListener("click", () => {
    if (openNativeMenuButton !== button) {
      openNativeMenuButton = button
      nativeMenuWasOpen = false
    }
    watchNativeMenuOpening()
  })
}

const clearClosedNativeMenuFocus = () => {
  if (!openNativeMenuButton) return

  if (findNativeMenuPanel()) {
    nativeMenuWasOpen = true
    return
  }

  if (!nativeMenuWasOpen) return

  openNativeMenuButton.querySelector<HTMLElement>(":focus")?.blur()
  openNativeMenuButton.blur()
  openNativeMenuButton = null
  nativeMenuWasOpen = false
}

const findTitleDisplayElement = (
  conversationElement: Element,
  chatTitle: string,
  nativeActionButton: HTMLElement
): HTMLElement | null => {
  const knownTitleElement = findConversationTitleElement(conversationElement)
  if (
    knownTitleElement &&
    knownTitleElement.tagName.toLowerCase() !== "a" &&
    !knownTitleElement.contains(nativeActionButton)
  ) {
    return knownTitleElement
  }

  const linkSelector = 'a.gem-nav-list-item, a[href*="/app/"], a[href*="/gem/"]'
  const link = conversationElement.matches(linkSelector)
    ? (conversationElement as HTMLAnchorElement)
    : conversationElement.querySelector<HTMLAnchorElement>(linkSelector)
  if (!link) return null

  const normalizedTitle = chatTitle.trim().replace(/\s+/g, " ")
  const candidates = Array.from(link.querySelectorAll<HTMLElement>("*"))

  const titleElement =
    candidates.find((candidate) => {
      if (candidate.contains(nativeActionButton)) return false

      const candidateText = (candidate.textContent || "")
        .trim()
        .replace(/\s+/g, " ")
      if (candidateText !== normalizedTitle) return false

      return !Array.from(candidate.children).some(
        (child) =>
          (child.textContent || "").trim().replace(/\s+/g, " ") ===
          normalizedTitle
      )
    }) ?? null
  if (titleElement) return titleElement

  const directTitleNode = Array.from(link.childNodes).find(
    (node) =>
      node.nodeType === Node.TEXT_NODE &&
      (node.textContent || "").trim().replace(/\s+/g, " ") === normalizedTitle
  )
  if (!directTitleNode) return null

  const titleWrapper = document.createElement("span")
  titleWrapper.setAttribute(TITLE_WRAPPER_ATTRIBUTE, "true")
  directTitleNode.before(titleWrapper)
  titleWrapper.appendChild(directTitleNode)
  return titleWrapper
}

// Width the title may use while the row is hovered: up to the leftmost
// visible action slot. Measured from the row's right edge so it stays right
// when the marker inset changes the title's left edge.
const updateTitleMaxWidth = (
  placementRow: HTMLElement,
  titleElement: HTMLElement,
  actionsWrapper: HTMLElement
) => {
  const firstButton = actionsWrapper.querySelector<HTMLButtonElement>(
    `.${FOLDER_BUTTON_CLASS}, .${BOOKMARK_BUTTON_CLASS}`
  )
  if (!firstButton) return

  const rowRect = placementRow.getBoundingClientRect()
  const titleRect = titleElement.getBoundingClientRect()
  if (rowRect.width === 0) return

  const buttonStyle = getComputedStyle(firstButton)
  const buttonRight = Number.parseFloat(buttonStyle.right)
  const buttonWidth = Number.parseFloat(buttonStyle.width)
  if (!Number.isFinite(buttonRight) || !Number.isFinite(buttonWidth)) return

  const firstActionLeft = rowRect.right - buttonRight - buttonWidth
  const availableWidth = Math.max(
    0,
    Math.floor(firstActionLeft - titleRect.left - TITLE_ACTION_GAP)
  )
  titleElement.style.setProperty(
    "--gemfolders-title-max-width",
    `${availableWidth}px`
  )
}

const remeasureTitles = () => {
  document
    .querySelectorAll<HTMLElement>(`.${ACTIONS_WRAPPER_CLASS}`)
    .forEach((wrapper) => {
      const row = wrapper.parentElement
      const title = row?.querySelector<HTMLElement>(`.${TITLE_CLASS}`)
      if (row && title) updateTitleMaxWidth(row, title, wrapper)
    })
}

const refreshMarker = (marker: HTMLElement, chatId: string) => {
  const folderColor = settingsCache.hideAddToFolderFromSidebar
    ? null
    : getChatFolderColor(foldersCache, chatId)
  const bookmarked =
    !settingsCache.hideBookmarksFromSidebar && isBookmarked(chatId)

  marker.dataset.folder = String(Boolean(folderColor))
  marker.dataset.bookmark = String(bookmarked)
  if (folderColor) {
    marker.style.setProperty("--gemfolders-marker-color", folderColor)
  } else {
    marker.style.removeProperty("--gemfolders-marker-color")
  }
}

// The wider inset is only worth its space while some chat shows a marker.
const syncMarkerInset = () => {
  const active =
    document.querySelector(
      `.${MARKER_CLASS}[data-folder="true"], .${MARKER_CLASS}[data-bookmark="true"]`
    ) !== null
  if (document.body.classList.contains(MARKERS_ACTIVE_CLASS) === active) return
  document.body.classList.toggle(MARKERS_ACTIVE_CLASS, active)
  remeasureTitles()
}

const ensureMarker = (placementRow: HTMLElement, chatId: string) => {
  let marker = placementRow.querySelector<HTMLElement>(
    `:scope > .${MARKER_CLASS}`
  )
  if (!marker) {
    marker = document.createElement("span")
    marker.className = MARKER_CLASS
    marker.setAttribute("aria-hidden", "true")
    placementRow.appendChild(marker)
  }
  marker.dataset.chatId = chatId
  refreshMarker(marker, chatId)
}

const injectButtonsIntoConversation = (conversationElement: Element) => {
  const chatId = extractChatId(conversationElement)
  if (!chatId) return

  const nativeActions = findConversationActionsContainer(conversationElement)
  if (!nativeActions) return

  const nativeActionButton = nativeActions.matches(
    NATIVE_ACTION_BUTTON_SELECTOR
  )
    ? nativeActions
    : nativeActions.querySelector<HTMLElement>(NATIVE_ACTION_BUTTON_SELECTOR)
  if (!nativeActionButton?.parentElement) return

  const placementRow = conversationElement as HTMLElement
  nativeActionButton.classList.add(NATIVE_ACTION_BUTTON_CLASS)
  nativeActionButton.parentElement.classList.add(ACTIONS_HOST_CLASS)
  trackNativeMenuButton(nativeActionButton)

  const existingWrapper = placementRow.querySelector<HTMLElement>(
    `:scope > .${ACTIONS_WRAPPER_CLASS}`
  )
  const chatTitle = extractChatTitle(conversationElement)
  placementRow.querySelectorAll(`.${TITLE_CLASS}`).forEach((element) => {
    element.classList.remove(TITLE_CLASS)
  })
  const titleElement = findTitleDisplayElement(
    conversationElement,
    chatTitle,
    nativeActionButton
  )
  titleElement?.classList.add(TITLE_CLASS)

  ensureMarker(placementRow, chatId)

  if (existingWrapper?.dataset.chatId === chatId) {
    if (titleElement) {
      updateTitleMaxWidth(placementRow, titleElement, existingWrapper)
    }
    rowResizeObserver?.observe(placementRow)
    return
  }
  existingWrapper?.remove()

  const wrapper = document.createElement("div")
  wrapper.className = ACTIONS_WRAPPER_CLASS
  wrapper.dataset.chatId = chatId
  wrapper.setAttribute("role", "group")
  wrapper.setAttribute("aria-label", "Chat organization actions")

  // DOM order matches the visual slots: folder on the left, bookmark right.
  if (!settingsCache.hideAddToFolderFromSidebar) {
    wrapper.appendChild(createFolderButton(chatId, chatTitle))
  }
  if (!settingsCache.hideBookmarksFromSidebar) {
    wrapper.appendChild(createBookmarkButton(chatId, chatTitle))
  }
  if (!wrapper.firstChild) return

  // Keep extension actions outside Gemini's native actions container. Gemini
  // owns the pinned indicator in that slot and swaps it for the three-dot menu
  // on hover; forcing its container visible breaks that native transition.
  placementRow.appendChild(wrapper)
  if (titleElement) {
    updateTitleMaxWidth(placementRow, titleElement, wrapper)
  }
  rowResizeObserver?.observe(placementRow)
}

const injectButtonsIntoVisibleConversations = () => {
  let conversations: HTMLElement[] = []
  try {
    conversations = queryConversationElements()
  } catch {
    return
  }
  conversations.forEach((conversation) => {
    try {
      injectButtonsIntoConversation(conversation)
    } catch {
      // One unexpected row layout must not stop the others.
    }
  })
  try {
    syncMarkerInset()
  } catch {
    // Cosmetic only.
  }
}

const scheduleInjection = () => {
  if (injectionFrame !== null) return
  injectionFrame = requestAnimationFrame(() => {
    injectionFrame = null
    injectButtonsIntoVisibleConversations()
    try {
      clearClosedNativeMenuFocus()
    } catch {
      // ignore
    }
  })
}

const removeInjectedMenuItems = () => {
  document
    .querySelectorAll(
      "[data-gemfolders-menu-item], .gemfolders-menu-bookmark-btn, .gemfolders-menu-folder-btn"
    )
    .forEach((item) => item.remove())
}

const removeInlineButtons = () => {
  document.querySelectorAll(`.${ACTIONS_WRAPPER_CLASS}`).forEach((wrapper) => {
    wrapper.remove()
  })
  document.querySelectorAll(`.${MARKER_CLASS}`).forEach((marker) => {
    marker.remove()
  })
  document.body.classList.remove(MARKERS_ACTIVE_CLASS)
  document.querySelectorAll(`.${ACTIONS_HOST_CLASS}`).forEach((host) => {
    host.classList.remove(ACTIONS_HOST_CLASS)
  })
  document
    .querySelectorAll(`.${NATIVE_ACTION_BUTTON_CLASS}`)
    .forEach((button) => button.classList.remove(NATIVE_ACTION_BUTTON_CLASS))
  document
    .querySelectorAll(
      ".gemfolders-organizer-parent-modified, .gemfolders-organizer-conversation-modified, .gemfolders-organizer-title-modified"
    )
    .forEach((element) => {
      ;(element as HTMLElement).style.removeProperty(
        "--gemfolders-title-max-width"
      )
      element.classList.remove(
        "gemfolders-organizer-parent-modified",
        "gemfolders-organizer-conversation-modified",
        TITLE_CLASS
      )
    })
  document
    .querySelectorAll<HTMLElement>(`[${TITLE_WRAPPER_ATTRIBUTE}]`)
    .forEach((wrapper) =>
      wrapper.replaceWith(...Array.from(wrapper.childNodes))
    )
}

const rebuildInlineButtons = () => {
  removeInlineButtons()
  scheduleInjection()
}

const cleanupPreviousLayout = () => {
  removeInlineButtons()
  document
    .querySelectorAll(".gemfolders-organizer-actions-wrapper")
    .forEach((wrapper) => {
      const nativeActions = wrapper.querySelector<HTMLElement>(
        ".conversation-actions-container"
      )
      if (nativeActions && wrapper.parentElement) {
        nativeActions.style.cssText = ""
        wrapper.parentElement.appendChild(nativeActions)
      }
      wrapper.remove()
    })
  document
    .querySelectorAll<HTMLElement>(".conversation-actions-container")
    .forEach((host) => {
      if (!host.classList.contains(ACTIONS_HOST_CLASS)) {
        host.style.cssText = ""
      }
    })
}

export const setupSidebarActionButtons = async () => {
  if (isSetup) return
  isSetup = true

  watchDomAnchor("conversation_list", probeConversationListAnchor)
  watchDomAnchor("sidebar_actions", probeSidebarActionsAnchor)

  cleanupPreviousLayout()
  removeInjectedMenuItems()
  injectStyles()

  const [loggedIn, bookmarks, folders, settings] = await Promise.all([
    checkLoginStatus(),
    getBookmarks(),
    getFolders(),
    getSettings(),
    checkUserProStatus()
  ])
  isLoggedIn = loggedIn
  bookmarksCache = bookmarks
  foldersCache = folders
  settingsCache = settings

  rowResizeObserver?.disconnect()
  rowResizeObserver = new ResizeObserver(scheduleInjection)
  injectButtonsIntoVisibleConversations()

  observer?.disconnect()
  observer = new MutationObserver(scheduleInjection)
  observer.observe(document.body, {
    attributeFilter: ["href", "jslog"],
    attributes: true,
    childList: true,
    subtree: true
  })

  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== "local") return

    if (changes["gemfolders-bookmarks"]) {
      bookmarksCache = changes["gemfolders-bookmarks"].newValue || []
      refreshAllButtons()
    }
    if (changes["gemfolders-folders"]) {
      foldersCache = changes["gemfolders-folders"].newValue || []
      refreshAllButtons()
    }
    if (changes["gemfolders-organizer-settings"]) {
      settingsCache =
        changes["gemfolders-organizer-settings"].newValue || DEFAULT_SETTINGS
      rebuildInlineButtons()
    }
  })

  globalThis.addEventListener("gemfolders-bookmark-sync", async () => {
    bookmarksCache = await getBookmarks()
    refreshAllButtons()
  })

  globalThis.addEventListener("gemfolders-folders-updated", async () => {
    foldersCache = await getFolders()
    refreshAllButtons()
  })

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") scheduleInjection()
  })
}

export const setupAuthListener = () => {
  supabase.auth.onAuthStateChange(async (_event, session) => {
    isLoggedIn = Boolean(session?.user)
    userAccessCache = null
    bookmarksCache = await getBookmarks()
    foldersCache = await getFolders()
    refreshAllButtons()
  })
}
