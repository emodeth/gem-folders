import {
  findPromptInput,
  GEMINI_SELECTORS,
  isInsidePromptInput,
  probePromptBoxAnchor,
  PROMPT_INPUT_SELECTOR
} from "./geminiDom"

jest.mock("~lib/analytics", () => ({ track: jest.fn() }))

// Mirrors the verified signed-out Gemini structure (attributes only).
const PROMPT_BOX_HTML = `
  <main>
    <form>
      <div class="x1 x2">
        <div contenteditable="true" role="textbox" aria-label="Enter a prompt here" class="a1b2"><p><br></p></div>
      </div>
    </form>
  </main>
`

const setPath = (path: string) => window.history.replaceState({}, "", path)

describe("prompt box anchor", () => {
  afterEach(() => {
    document.body.replaceChildren()
    setPath("/")
  })

  it("registers the verified selector under PROMPT_INPUT", () => {
    expect(GEMINI_SELECTORS.PROMPT_INPUT).toEqual([PROMPT_INPUT_SELECTOR])
    expect(PROMPT_INPUT_SELECTOR).not.toMatch(/\./) // never class names
  })

  it("finds the contenteditable textbox inside the main form", () => {
    document.body.innerHTML = PROMPT_BOX_HTML
    const box = findPromptInput()
    expect(box?.getAttribute("aria-label")).toBe("Enter a prompt here")
    expect(isInsidePromptInput(box?.querySelector("p") ?? null)).toBe(true)
  })

  it("finds the signed-in prompt box, which has no form around it", () => {
    document.body.innerHTML = `
      <main>
        <div contenteditable="true"></div>
        <input-area-v2><fieldset role="none"><rich-textarea enterkeyhint="send">
          <div id="box" contenteditable="true" role="textbox" aria-multiline="true"><p><br></p></div>
        </rich-textarea></fieldset></input-area-v2>
      </main>
    `
    const box = document.getElementById("box")
    expect(findPromptInput()).toBe(box)
    expect(isInsidePromptInput(box?.querySelector("p") ?? null)).toBe(true)
    setPath("/app")
    expect(probePromptBoxAnchor()).toBeNull()
  })

  it("ignores editable areas outside the main form", () => {
    document.body.innerHTML = `
      <div contenteditable="true" role="textbox"></div>
      <main><div contenteditable="true" role="textbox"></div></main>
    `
    expect(findPromptInput()).toBeNull()
    expect(isInsidePromptInput(document.body)).toBe(false)
    expect(isInsidePromptInput(null)).toBe(false)
  })

  it("reports PROMPT_INPUT only on pages that should have a prompt box", () => {
    setPath("/app/abc123")
    expect(probePromptBoxAnchor()).toBe("PROMPT_INPUT")
    document.body.innerHTML = PROMPT_BOX_HTML
    expect(probePromptBoxAnchor()).toBeNull()

    document.body.replaceChildren()
    setPath("/")
    expect(probePromptBoxAnchor()).toBe("PROMPT_INPUT")
    setPath("/gem/coding-partner/xyz")
    expect(probePromptBoxAnchor()).toBe("PROMPT_INPUT")

    setPath("/gems/view")
    expect(probePromptBoxAnchor()).toBeNull()
    setPath("/settings")
    expect(probePromptBoxAnchor()).toBeNull()
  })
})
