// Reads the open Gemini chat from the DOM through a small adapter so the
// selectors (unverified, see geminiDom.ts) can be swapped without touching the
// export logic.

import {
  elementToMarkdown,
  type ConversationExport,
  type ConversationTurn
} from "./exportFormat"
import {
  CONVERSATION_CONTAINER_SELECTOR,
  MODEL_TURN_SELECTOR,
  USER_TURN_SELECTOR,
  type DomAnchorProbe
} from "./geminiDom"

export interface ConversationSelectors {
  container: string | null
  userTurn: string | null
  modelTurn: string | null
}

export interface ConversationDomAdapter {
  /** False while the selectors are unverified stubs. */
  isConfigured(): boolean
  findContainer(root: ParentNode): Element | null
  /** Turn elements in document order. */
  findTurns(container: Element): { role: ConversationTurn["role"]; element: Element }[]
}

export const createSelectorConversationAdapter = (
  selectors: ConversationSelectors
): ConversationDomAdapter => {
  const { container, userTurn, modelTurn } = selectors
  const isConfigured = () => Boolean(container && userTurn && modelTurn)
  return {
    isConfigured,
    findContainer: (root) => (isConfigured() ? root.querySelector(container as string) : null),
    findTurns: (el) => {
      if (!isConfigured()) return []
      const user = userTurn as string
      const model = modelTurn as string
      const turns: { role: ConversationTurn["role"]; element: Element }[] = []
      for (const element of Array.from(el.querySelectorAll(`${user}, ${model}`))) {
        // Skip a turn nested in another matched turn.
        const parent = element.parentElement?.closest(`${user}, ${model}`)
        if (parent && el.contains(parent)) continue
        turns.push({ role: element.matches(user) ? "user" : "model", element })
      }
      return turns
    }
  }
}

export const geminiConversationAdapter = createSelectorConversationAdapter({
  container: CONVERSATION_CONTAINER_SELECTOR,
  userTurn: USER_TURN_SELECTOR,
  modelTurn: MODEL_TURN_SELECTOR
})

export type ReadConversationResult =
  | { status: "ok"; conversation: ConversationExport }
  | { status: "unsupported" } // selectors not verified yet
  | { status: "empty" } // no open chat / no turns found

const CHAT_PATH = /^\/(?:app|gem\/[^/]+)\/[^/?#]+/

/** Chat title from the tab title, without the trailing app name. */
export const titleFromDocument = (title: string): string => {
  const stripped = title.replace(/\s*[-–|]\s*(Google\s+)?Gemini\s*$/i, "").trim()
  return /^(Google\s+)?Gemini$/i.test(stripped) ? "" : stripped
}

export function readOpenConversation(
  adapter: ConversationDomAdapter = geminiConversationAdapter,
  doc: Document = document
): ReadConversationResult {
  if (!adapter.isConfigured()) return { status: "unsupported" }
  const container = adapter.findContainer(doc)
  if (!container) return { status: "empty" }
  const turns: ConversationTurn[] = adapter
    .findTurns(container)
    .map(({ role, element }) => ({ role, markdown: elementToMarkdown(element) }))
    .filter((turn) => turn.markdown.length > 0)
  if (turns.length === 0) return { status: "empty" }
  return {
    status: "ok",
    conversation: {
      title: titleFromDocument(doc.title),
      url: doc.location?.href ?? "",
      turns
    }
  }
}

/**
 * Breakage probe for chat export. Inert while the selectors are stubs, and
 * only checks chat pages, so it never raises a false alarm.
 */
export const probeConversationAnchor: DomAnchorProbe = () => {
  const adapter = geminiConversationAdapter
  if (!adapter.isConfigured()) return null
  if (!CHAT_PATH.test(globalThis.location?.pathname ?? "")) return null
  const container = adapter.findContainer(document)
  if (!container) return "CONVERSATION_CONTAINER"
  const turns = adapter.findTurns(container)
  if (!turns.some((t) => t.role === "user")) return "USER_TURN"
  if (!turns.some((t) => t.role === "model")) return "MODEL_TURN"
  return null
}
