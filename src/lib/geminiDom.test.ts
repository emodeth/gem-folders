import { track } from "~lib/analytics"

import { DOM_SELECTOR_KEYS, sanitizeProps } from "./analyticsSchema"
import {
  DOM_ANCHOR_TIMEOUT_MS,
  findFolderWidgetInjectionPoint,
  GEMINI_SELECTORS,
  probeConversationListAnchor,
  probeFolderWidgetAnchor,
  probeSidebarActionsAnchor,
  resetDomInjectionReports,
  watchDomAnchor
} from "./geminiDom"

jest.mock("~lib/analytics", () => ({ track: jest.fn() }))

describe("findFolderWidgetInjectionPoint", () => {
  afterEach(() => {
    document.body.replaceChildren()
  })

  it("uses the start of recents as the stable sidebar boundary", () => {
    document.body.innerHTML = `
      <side-navigation>
        <expandable-section data-test-id="notebooks-expandable-section" storagekey="notebooks">
          <a href="/notebook/one">Notebook</a>
        </expandable-section>
        <div class="section-divider"></div>
        <expandable-section id="recents" data-test-id="chats-expandable-section" storagekey="chats">
          <div data-test-id="expandable-section-content">
            <div class="expandable-section-content-inner">
              <div class="chat-history">
                <div class="chat-history-list"></div>
              </div>
            </div>
          </div>
        </expandable-section>
      </side-navigation>
    `

    const recents = document.getElementById("recents")
    expect(findFolderWidgetInjectionPoint()).toEqual({
      element: recents,
      position: "before"
    })
  })

  it("falls back to the last notebook item instead of the sidebar layout", () => {
    document.body.innerHTML = `
      <side-navigation>
        <div class="sidebar-layout">
          <section class="notebook-area">
            <gem-nav-list-item id="notebook-one">
              <a href="/notebook/one">Notebook one</a>
            </gem-nav-list-item>
            <gem-nav-list-item id="notebook-two">
              <a href="/notebook/two">Notebook two</a>
            </gem-nav-list-item>
          </section>
          <footer class="account-footer">Account</footer>
        </div>
      </side-navigation>
    `

    const lastNotebook = document.getElementById("notebook-two")
    expect(findFolderWidgetInjectionPoint()).toEqual({
      element: lastNotebook,
      position: "after"
    })
  })

  it("finds recents in the side-navigation-v2 layout despite earlier navigation lists", () => {
    document.body.innerHTML = `
      <side-navigation-v2>
        <side-navigation-content>
          <infinite-scroller class="chat-history">
            <div class="top-action-list">
              <mat-nav-list role="navigation">
                <gem-nav-list-item data-test-id="reset-button"></gem-nav-list-item>
              </mat-nav-list>
            </div>
            <div class="chat-history">
              <expandable-section id="recents" data-test-id="chats-expandable-section" storagekey="chats">
                <div class="chat-history-list"></div>
              </expandable-section>
            </div>
          </infinite-scroller>
        </side-navigation-content>
      </side-navigation-v2>
    `

    expect(findFolderWidgetInjectionPoint()).toEqual({
      element: document.getElementById("recents"),
      position: "before"
    })
  })

  it("falls back to the chat history block when no section markers exist", () => {
    document.body.innerHTML = `
      <side-navigation-v2>
        <side-navigation-content>
          <infinite-scroller class="chat-history">
            <div class="top-action-list">
              <mat-nav-list role="navigation"></mat-nav-list>
            </div>
            <div id="history" class="chat-history"></div>
          </infinite-scroller>
        </side-navigation-content>
      </side-navigation-v2>
    `

    expect(findFolderWidgetInjectionPoint()).toEqual({
      element: document.getElementById("history"),
      position: "before"
    })
  })

  it("climbs from a small navigation list to the real sidebar when the host tag is unknown", () => {
    document.body.innerHTML = `
      <div class="unknown-sidebar-host">
        <infinite-scroller>
          <mat-nav-list role="navigation"></mat-nav-list>
          <div id="history" class="chat-history"></div>
        </infinite-scroller>
      </div>
    `

    expect(findFolderWidgetInjectionPoint()).toEqual({
      element: document.getElementById("history"),
      position: "before"
    })
  })

  it("waits when only a transient Gems control has rendered", () => {
    document.body.innerHTML = `
      <side-navigation>
        <div data-test-id="gems-chip">Gems</div>
      </side-navigation>
    `

    expect(findFolderWidgetInjectionPoint()).toBeNull()
  })
})

describe("DOM breakage alarm", () => {
  const trackMock = track as jest.MockedFunction<typeof track>
  const healthySidebar = `
    <side-navigation>
      <expandable-section id="recents" data-test-id="chats-expandable-section" storagekey="chats">
        <div class="chat-history-list"></div>
      </expandable-section>
    </side-navigation>
  `

  beforeEach(() => {
    jest.useFakeTimers()
    trackMock.mockClear()
    resetDomInjectionReports()
  })

  afterEach(() => {
    jest.useRealTimers()
    document.body.replaceChildren()
  })

  const failureEvents = () =>
    trackMock.mock.calls.filter(([event]) => event === "dom_injection_failed")

  it("reports a broken anchor exactly once, even when checked repeatedly", () => {
    document.body.innerHTML = `<div class="some-new-gemini-layout"></div>`

    watchDomAnchor("folder_widget", probeFolderWidgetAnchor)
    watchDomAnchor("folder_widget", probeFolderWidgetAnchor)
    jest.advanceTimersByTime(DOM_ANCHOR_TIMEOUT_MS + 1)
    watchDomAnchor("folder_widget", probeFolderWidgetAnchor)
    jest.advanceTimersByTime(DOM_ANCHOR_TIMEOUT_MS * 3)

    expect(failureEvents()).toEqual([
      [
        "dom_injection_failed",
        { component: "folder_widget", selector_key: "SIDE_NAV" }
      ]
    ])
  })

  it("does not report before the timeout has elapsed", () => {
    document.body.innerHTML = `<div></div>`

    watchDomAnchor("conversation_list", probeConversationListAnchor)
    jest.advanceTimersByTime(DOM_ANCHOR_TIMEOUT_MS - 1)

    expect(failureEvents()).toHaveLength(0)
  })

  it("names the missing inner anchor when the sidebar exists", () => {
    document.body.innerHTML = `<side-navigation><div></div></side-navigation>`

    watchDomAnchor("conversation_list", probeConversationListAnchor)
    jest.advanceTimersByTime(DOM_ANCHOR_TIMEOUT_MS)

    expect(failureEvents()).toEqual([
      [
        "dom_injection_failed",
        { component: "conversation_list", selector_key: "CONVERSATIONS_LIST" }
      ]
    ])
  })

  it("sends nothing when the anchor is present", () => {
    document.body.innerHTML = healthySidebar

    watchDomAnchor("folder_widget", probeFolderWidgetAnchor)
    watchDomAnchor("conversation_list", probeConversationListAnchor)
    watchDomAnchor("sidebar_actions", probeSidebarActionsAnchor)
    jest.advanceTimersByTime(DOM_ANCHOR_TIMEOUT_MS * 2)

    expect(failureEvents()).toHaveLength(0)
  })

  it("sends nothing when the anchor appears late but within the window", () => {
    document.body.innerHTML = `<div></div>`

    watchDomAnchor("folder_widget", probeFolderWidgetAnchor)
    jest.advanceTimersByTime(DOM_ANCHOR_TIMEOUT_MS / 2)
    document.body.innerHTML = healthySidebar
    jest.advanceTimersByTime(DOM_ANCHOR_TIMEOUT_MS)

    expect(failureEvents()).toHaveLength(0)
  })

  it("reports chat rows that lost their actions container", () => {
    document.body.innerHTML = `
      <side-navigation>
        <div class="chat-history-list">
          <div data-test-id="conversation"><a href="/app/abc">Private title</a></div>
        </div>
      </side-navigation>
    `
    watchDomAnchor("sidebar_actions", probeSidebarActionsAnchor)
    jest.advanceTimersByTime(DOM_ANCHOR_TIMEOUT_MS)

    expect(failureEvents()).toEqual([
      [
        "dom_injection_failed",
        { component: "sidebar_actions", selector_key: "CHAT_ACTIONS_MENU" }
      ]
    ])
    expect(JSON.stringify(trackMock.mock.calls)).not.toContain("Private title")
  })

  it("never lets a throwing probe crash the watcher", () => {
    const probe = jest.fn((): null => {
      throw new Error("boom")
    })

    expect(() => {
      watchDomAnchor("prompt_box", probe)
      jest.advanceTimersByTime(DOM_ANCHOR_TIMEOUT_MS * 2)
    }).not.toThrow()
    expect(failureEvents()).toHaveLength(0)
  })

  it("only uses selector keys that survive sanitizeProps", () => {
    for (const key of Object.keys(GEMINI_SELECTORS)) {
      expect(DOM_SELECTOR_KEYS).toContain(key)
      expect(sanitizeProps({ selector_key: key })).toEqual({ selector_key: key })
    }
  })
})
