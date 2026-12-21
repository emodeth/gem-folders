// Prompt library: pure data helpers (no chrome or React APIs) so they can be
// unit tested. Prompt content never leaves chrome.storage.local or the user's
// own synced Supabase row, and is never sent to analytics.

export interface SavedPrompt {
  id: string
  title: string
  text: string
  /** Optional free-form folder label used to group prompts. */
  folder?: string
  createdAt: number
  updatedAt: number
}

export interface PromptInput {
  title: string
  text: string
  folder?: string
}

export const PROMPT_TITLE_MAX = 120
export const PROMPT_FOLDER_MAX = 60
export const PROMPT_TEXT_MAX = 20_000

export type PromptValidationError = "titleRequired" | "textRequired"

/** Trims and clamps user input. Returns an error key when invalid. */
export function normalizePromptInput(
  input: PromptInput
): { ok: true; value: PromptInput } | { ok: false; error: PromptValidationError } {
  const title = (input.title || "").trim().slice(0, PROMPT_TITLE_MAX)
  const text = (input.text || "").replace(/\s+$/, "").slice(0, PROMPT_TEXT_MAX)
  const folder = (input.folder || "").trim().slice(0, PROMPT_FOLDER_MAX)
  if (!title) return { ok: false, error: "titleRequired" }
  if (!text.trim()) return { ok: false, error: "textRequired" }
  return { ok: true, value: folder ? { title, text, folder } : { title, text } }
}

export function addPrompt(
  prompts: SavedPrompt[],
  input: PromptInput,
  id: string,
  now: number = Date.now()
): SavedPrompt[] {
  const prompt: SavedPrompt = { id, ...input, createdAt: now, updatedAt: now }
  return [prompt, ...prompts]
}

export function updatePrompt(
  prompts: SavedPrompt[],
  id: string,
  input: PromptInput,
  now: number = Date.now()
): SavedPrompt[] {
  return prompts.map((prompt) => {
    if (prompt.id !== id) return prompt
    const next: SavedPrompt = {
      id: prompt.id,
      title: input.title,
      text: input.text,
      createdAt: prompt.createdAt,
      updatedAt: now
    }
    if (input.folder) next.folder = input.folder
    return next
  })
}

export function removePrompt(prompts: SavedPrompt[], id: string): SavedPrompt[] {
  return prompts.filter((prompt) => prompt.id !== id)
}

/** Drops malformed entries (e.g. from an older or corrupted cloud row). */
export function sanitizePrompts(value: unknown): SavedPrompt[] {
  if (!Array.isArray(value)) return []
  const seen = new Set<string>()
  const out: SavedPrompt[] = []
  for (const raw of value) {
    if (!raw || typeof raw !== "object") continue
    const p = raw as Record<string, unknown>
    if (typeof p.id !== "string" || !p.id || seen.has(p.id)) continue
    if (typeof p.title !== "string" || typeof p.text !== "string") continue
    seen.add(p.id)
    const prompt: SavedPrompt = {
      id: p.id,
      title: p.title,
      text: p.text,
      createdAt: typeof p.createdAt === "number" ? p.createdAt : 0,
      updatedAt: typeof p.updatedAt === "number" ? p.updatedAt : 0
    }
    if (typeof p.folder === "string" && p.folder.trim()) prompt.folder = p.folder
    out.push(prompt)
  }
  return out
}

/** Distinct folder labels, sorted case-insensitively. */
export function listPromptFolders(prompts: SavedPrompt[]): string[] {
  const byKey = new Map<string, string>()
  for (const prompt of prompts) {
    if (!prompt.folder) continue
    const key = prompt.folder.toLowerCase()
    if (!byKey.has(key)) byKey.set(key, prompt.folder)
  }
  return [...byKey.values()].sort((a, b) =>
    a.localeCompare(b, undefined, { sensitivity: "base" })
  )
}

/**
 * Case-insensitive search over title, folder and text. Every whitespace
 * separated term must match somewhere. Title matches rank first, then the
 * most recently updated.
 */
export function searchPrompts(prompts: SavedPrompt[], query: string): SavedPrompt[] {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean)
  const sorted = [...prompts].sort((a, b) => b.updatedAt - a.updatedAt)
  if (terms.length === 0) return sorted

  const scored: { prompt: SavedPrompt; score: number }[] = []
  for (const prompt of sorted) {
    const title = prompt.title.toLowerCase()
    const folder = (prompt.folder || "").toLowerCase()
    const text = prompt.text.toLowerCase()
    let score = 0
    let matchesAll = true
    for (const term of terms) {
      if (title.includes(term)) score += 3
      else if (folder.includes(term)) score += 2
      else if (text.includes(term)) score += 1
      else {
        matchesAll = false
        break
      }
    }
    if (matchesAll) scored.push({ prompt, score })
  }
  // Stable sort keeps recency order within the same score.
  return scored.sort((a, b) => b.score - a.score).map((entry) => entry.prompt)
}

/** Wraps keyboard navigation within a list of `count` items. */
export function moveSelection(current: number, delta: number, count: number): number {
  if (count <= 0) return 0
  return (((current + delta) % count) + count) % count
}

export function promptPreview(text: string, max = 90): string {
  const flat = text.replace(/\s+/g, " ").trim()
  return flat.length > max ? `${flat.slice(0, max - 1)}…` : flat
}

// ─── Picker triggers ──────────────────────────────────────────────────

interface KeyLike {
  key: string
  ctrlKey: boolean
  metaKey: boolean
  shiftKey: boolean
  altKey: boolean
}

/** Ctrl+Shift+P (Windows/Linux) or Cmd+Shift+P (macOS). */
export function isPromptPickerShortcut(event: KeyLike): boolean {
  return (
    (event.ctrlKey || event.metaKey) &&
    event.shiftKey &&
    !event.altKey &&
    event.key.toLowerCase() === "p"
  )
}

export function formatPromptShortcut(isMac: boolean): string {
  return isMac ? "⌘⇧P" : "Ctrl+Shift+P"
}

/** "/" typed with no modifiers into an empty prompt box. */
export function isSlashTrigger(event: KeyLike, promptBoxText: string): boolean {
  return (
    event.key === "/" &&
    !event.ctrlKey &&
    !event.metaKey &&
    !event.altKey &&
    isPromptTextEmpty(promptBoxText)
  )
}

/** Contenteditable boxes often hold a lone newline or zero-width chars when empty. */
export function isPromptTextEmpty(text: string | null | undefined): boolean {
  return !(text || "").replace(/[\s​﻿]/g, "")
}
