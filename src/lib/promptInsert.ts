// Inserting text into Gemini's contenteditable prompt box so its editor
// framework sees the change (plain DOM edits are ignored or reverted).

const placeCaretAtEnd = (element: HTMLElement) => {
  const selection = globalThis.getSelection?.()
  if (!selection) return
  const range = document.createRange()
  range.selectNodeContents(element)
  range.collapse(false)
  selection.removeAllRanges()
  selection.addRange(range)
}

/** Copies the current selection if it is inside `element`. */
export const captureSelection = (element: HTMLElement | null): Range | null => {
  if (!element) return null
  const selection = globalThis.getSelection?.()
  if (!selection || selection.rangeCount === 0) return null
  const range = selection.getRangeAt(0)
  return element.contains(range.commonAncestorContainer) ? range.cloneRange() : null
}

const restoreSelection = (element: HTMLElement, range: Range | null) => {
  const selection = globalThis.getSelection?.()
  if (range && selection && element.contains(range.commonAncestorContainer)) {
    selection.removeAllRanges()
    selection.addRange(range)
    return
  }
  placeCaretAtEnd(element)
}

const tryExecCommand = (text: string): boolean => {
  try {
    if (typeof document.execCommand !== "function") return false
    return document.execCommand("insertText", false, text)
  } catch {
    return false
  }
}

/** Fallback: a cancellable beforeinput, then a manual insert plus input event. */
const insertWithInputEvents = (element: HTMLElement, text: string) => {
  const init: InputEventInit = {
    inputType: "insertText",
    data: text,
    bubbles: true,
    cancelable: true,
    composed: true
  }
  const proceed = element.dispatchEvent(new InputEvent("beforeinput", init))
  if (proceed) {
    const selection = globalThis.getSelection?.()
    if (selection && selection.rangeCount > 0) {
      const range = selection.getRangeAt(0)
      range.deleteContents()
      const node = document.createTextNode(text)
      range.insertNode(node)
      range.setStartAfter(node)
      range.collapse(true)
      selection.removeAllRanges()
      selection.addRange(range)
    } else {
      element.append(text)
    }
  }
  element.dispatchEvent(
    new InputEvent("input", { ...init, cancelable: false })
  )
}

/**
 * Focuses `element`, restores the caret (or moves it to the end) and inserts
 * `text`. Uses execCommand("insertText") first because it goes through the
 * browser's native editing pipeline, which rich-text editors listen to.
 */
export const insertTextIntoPromptBox = (
  element: HTMLElement,
  text: string,
  savedRange: Range | null = null
): void => {
  element.focus()
  restoreSelection(element, savedRange)
  const before = element.textContent ?? ""
  const inserted = tryExecCommand(text)
  if (!inserted || (element.textContent ?? "") === before) {
    insertWithInputEvents(element, text)
  }
}
