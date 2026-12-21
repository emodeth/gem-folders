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

  it("is a stub until the real selectors are verified", () => {
    expect(geminiConversationAdapter.isConfigured()).toBe(false)
    expect(GEMINI_SELECTORS.USER_TURN).toEqual([])
    expect(readOpenConversation()).toEqual({ status: "unsupported" })
    expect(probeConversationAnchor()).toBeNull()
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
