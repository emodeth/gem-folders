import {
  createSelectorConversationAdapter,
  geminiConversationAdapter,
  probeConversationAnchor,
  readOpenConversation,
  titleFromDocument
} from "./geminiConversation"
import { GEMINI_SELECTORS } from "./geminiDom"

jest.mock("~lib/analytics", () => ({ track: jest.fn() }))

// Test-only fixture selectors. These are NOT Gemini's selectors; the real
// ones stay TODO in geminiDom.ts until DOM samples are provided.
const fixture = createSelectorConversationAdapter({
  container: "[data-fixture=conversation]",
  userTurn: "[data-fixture=user]",
  modelTurn: "[data-fixture=model]"
})

describe("conversation adapter", () => {
  afterEach(() => {
    document.body.replaceChildren()
    document.title = ""
  })

  it("uses the verified Gemini selectors", () => {
    expect(geminiConversationAdapter.isConfigured()).toBe(true)
    expect(GEMINI_SELECTORS.USER_TURN).toEqual(["user-query .query-text"])
    // No chat open: nothing to read, and the probe stays quiet off chat pages.
    expect(readOpenConversation()).toEqual({ status: "empty" })
    expect(probeConversationAnchor()).toBeNull()
  })

  it("an unconfigured adapter reports unsupported", () => {
    const stub = createSelectorConversationAdapter({
      container: null,
      userTurn: null,
      modelTurn: null
    })
    expect(stub.isConfigured()).toBe(false)
    expect(readOpenConversation(stub)).toEqual({ status: "unsupported" })
  })

  it("reads turns in document order through a configured adapter", () => {
    document.title = "Trip ideas - Gemini"
    document.body.innerHTML = `
      <div data-fixture="conversation">
        <div data-fixture="user"><p>Where to go?</p></div>
        <div data-fixture="model"><p><b>Lisbon</b></p><ul><li>Trams</li></ul></div>
        <div data-fixture="user"><p>   </p></div>
      </div>
    `
    const result = readOpenConversation(fixture)
    expect(result).toEqual({
      status: "ok",
      conversation: {
        title: "Trip ideas",
        url: "http://localhost/",
        turns: [
          { role: "user", markdown: "Where to go?" },
          { role: "model", markdown: "**Lisbon**\n\n- Trams" }
        ]
      }
    })
  })

  it("reports an empty page", () => {
    expect(readOpenConversation(fixture)).toEqual({ status: "empty" })
    document.body.innerHTML = `<div data-fixture="conversation"></div>`
    expect(readOpenConversation(fixture)).toEqual({ status: "empty" })
  })

  it("strips the app name from the tab title", () => {
    expect(titleFromDocument("My chat – Google Gemini")).toBe("My chat")
    expect(titleFromDocument("Gemini")).toBe("")
  })
})

// Built from an attribute-only sample of the real Gemini page (2026-12-22);
// the text is made up.
describe("Gemini selectors", () => {
  afterEach(() => {
    document.body.innerHTML = ""
  })

  it("reads the real Gemini structure without UI chrome", () => {
    document.body.innerHTML = `
      <infinite-scroller data-test-id="chat-history-container" class="chat-history">
        <div class="conversation-container">
          <user-query><span class="user-query-container"><user-query-content>
            <div class="query-content"><div class="query-text">
              <h5 class="cdk-visually-hidden screen-reader-user-query-label">You said</h5>
              <p class="query-text-line" aria-hidden="true">Give me a list</p>
            </div></div>
            <div class="luminous-actions-container"><button>Copy</button></div>
          </user-query-content></span></user-query>
          <model-response><response-container><div class="response-content">
            <thinking-overlay>Thinking about it</thinking-overlay>
            <h6 class="cdk-visually-hidden">Gemini said</h6>
            <model-response-content><message-content>
              <div class="markdown markdown-main-panel">
                <ul><li><p>One</p></li><li><p>Two</p></li></ul>
                <response-element><code-block><div class="code-block">
                  <div class="code-block-decoration"><span>Python</span><div class="buttons"><button>Copy code</button></div></div>
                  <pre><code class="code-container language-python">print("hi")</code></pre>
                </div></code-block></response-element>
              </div>
            </message-content></model-response-content>
            <message-actions><button>Good response</button></message-actions>
          </div></response-container></model-response>
        </div>
      </infinite-scroller>`
    const result = readOpenConversation()
    expect(result.status).toBe("ok")
    if (result.status !== "ok") return
    expect(result.conversation.turns).toEqual([
      { role: "user", markdown: "Give me a list" },
      {
        role: "model",
        markdown: ["- One", "- Two", "", "```python", 'print("hi")', "```"].join("\n")
      }
    ])
  })
})

