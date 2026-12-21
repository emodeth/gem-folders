import { captureSelection, insertTextIntoPromptBox } from "./promptInsert"

const setup = (html = "") => {
  document.body.innerHTML = `<main><form><div contenteditable="true" role="textbox" aria-label="Prompt">${html}</div></form></main>`
  return document.querySelector('[role="textbox"]') as HTMLElement
}

describe("insertTextIntoPromptBox", () => {
  const originalExec = document.execCommand

  afterEach(() => {
    document.execCommand = originalExec
    document.body.replaceChildren()
  })

  it("uses execCommand insertText when the browser supports it", () => {
    const box = setup()
    const exec = jest.fn((_cmd: string, _ui?: boolean, value?: string) => {
      box.textContent = (box.textContent ?? "") + value
      return true
    })
    document.execCommand = exec as unknown as typeof document.execCommand

    insertTextIntoPromptBox(box, "Hello")

    expect(exec).toHaveBeenCalledWith("insertText", false, "Hello")
    expect(box.textContent).toBe("Hello")
    expect(document.activeElement).toBe(box)
  })

  it("falls back to beforeinput/input events and inserts at the caret", () => {
    const box = setup("ab")
    document.execCommand = jest.fn(() => false) as unknown as typeof document.execCommand
    const events: string[] = []
    box.addEventListener("beforeinput", (e) => events.push(`before:${(e as InputEvent).data}`))
    box.addEventListener("input", (e) => events.push(`input:${(e as InputEvent).inputType}`))

    // Caret between "a" and "b".
    const range = document.createRange()
    range.setStart(box.firstChild as Text, 1)
    range.collapse(true)

    insertTextIntoPromptBox(box, "X", range)

    expect(box.textContent).toBe("aXb")
    expect(events).toEqual(["before:X", "input:insertText"])
  })

  it("lets the editor handle a cancelled beforeinput", () => {
    const box = setup("")
    document.execCommand = jest.fn(() => false) as unknown as typeof document.execCommand
    box.addEventListener("beforeinput", (e) => {
      e.preventDefault()
      box.textContent = "handled"
    })

    insertTextIntoPromptBox(box, "X")
    expect(box.textContent).toBe("handled")
  })
})

describe("captureSelection", () => {
  it("only returns a range inside the element", () => {
    const box = setup("text")
    const outside = document.createElement("p")
    outside.textContent = "other"
    document.body.appendChild(outside)

    const selection = window.getSelection() as Selection
    const inside = document.createRange()
    inside.selectNodeContents(box)
    selection.removeAllRanges()
    selection.addRange(inside)
    expect(captureSelection(box)).not.toBeNull()

    const other = document.createRange()
    other.selectNodeContents(outside)
    selection.removeAllRanges()
    selection.addRange(other)
    expect(captureSelection(box)).toBeNull()
    expect(captureSelection(null)).toBeNull()
  })
})
