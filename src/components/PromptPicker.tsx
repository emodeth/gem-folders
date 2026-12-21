import { MessageSquareText } from "lucide-react"
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react"

import { usePrompts } from "~context/PromptContext"
import {
  findPromptInput,
  isInsidePromptInput,
  probePromptBoxAnchor,
  watchDomAnchor
} from "~lib/geminiDom"
import { useI18n } from "~lib/i18n"
import { captureSelection, insertTextIntoPromptBox } from "~lib/promptInsert"
import {
  isPromptPickerShortcut,
  isSlashTrigger,
  moveSelection,
  promptPreview,
  searchPrompts,
  type SavedPrompt
} from "~lib/prompts"

/** Opens the extension sidebar on a given tab. */
export const SELECT_SIDEBAR_TAB_EVENT = "gemfolders-organizer-select-tab"

type Trigger = "shortcut" | "slash"

interface PickerState {
  trigger: Trigger
  target: HTMLElement | null
  range: Range | null
  rect: DOMRect | null
}

const PANEL_GAP = 8
const PANEL_MAX_HEIGHT = 360

const panelPosition = (rect: DOMRect | null): React.CSSProperties => {
  const viewportW = globalThis.innerWidth || 1024
  const viewportH = globalThis.innerHeight || 768
  if (!rect || rect.width === 0) {
    const width = Math.min(560, viewportW - 32)
    return { left: (viewportW - width) / 2, top: viewportH * 0.2, width }
  }
  const width = Math.max(320, Math.min(rect.width, 640, viewportW - 32))
  const left = Math.max(16, Math.min(rect.left, viewportW - width - 16))
  // Open above the prompt box (it sits at the bottom), unless there is no room.
  if (rect.top > PANEL_MAX_HEIGHT / 2) {
    return { left, width, bottom: viewportH - rect.top + PANEL_GAP }
  }
  return { left, width, top: rect.bottom + PANEL_GAP }
}

const PromptPicker: React.FC = () => {
  const { t } = useI18n()
  const { prompts } = usePrompts()
  const [state, setState] = useState<PickerState | null>(null)
  const [query, setQuery] = useState("")
  const [selected, setSelected] = useState(0)
  const panelRef = useRef<HTMLDivElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLUListElement>(null)
  const isOpen = state !== null
  const isOpenRef = useRef(false)
  isOpenRef.current = isOpen

  const results = useMemo(() => searchPrompts(prompts, query), [prompts, query])

  useEffect(() => watchDomAnchor("prompt_box", probePromptBoxAnchor), [])

  const open = useCallback((trigger: Trigger) => {
    const target = findPromptInput()
    setQuery("")
    setSelected(0)
    setState({
      trigger,
      target,
      range: captureSelection(target),
      rect: target?.getBoundingClientRect() ?? null
    })
  }, [])

  const stateRef = useRef<PickerState | null>(null)
  stateRef.current = state

  const close = useCallback((options: { restoreSlash?: boolean } = {}) => {
    const current = stateRef.current
    setState(null)
    if (!current?.target?.isConnected) return
    // Give the "/" back when the picker was opened by typing it.
    if (options.restoreSlash && current.trigger === "slash") {
      insertTextIntoPromptBox(current.target, "/", current.range)
    } else {
      current.target.focus()
    }
  }, [])

  const insert = useCallback(
    (prompt: SavedPrompt | undefined) => {
      if (!prompt || !state) return
      const target = state.target?.isConnected ? state.target : findPromptInput()
      setState(null)
      if (target) insertTextIntoPromptBox(target, prompt.text, state.range)
    },
    [state]
  )

  // Triggers inside Gemini's page.
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (isOpenRef.current) return
      if (isPromptPickerShortcut(event)) {
        event.preventDefault()
        event.stopPropagation()
        open("shortcut")
        return
      }
      if (event.key !== "/" || !isInsidePromptInput(event.target)) return
      const input = findPromptInput()
      if (input && isSlashTrigger(event, input.textContent ?? "")) {
        event.preventDefault()
        event.stopPropagation()
        open("slash")
      }
    }
    document.addEventListener("keydown", handleKeyDown, true)
    return () => document.removeEventListener("keydown", handleKeyDown, true)
  }, [open])

  // Keep the page's own shortcuts from reacting while the picker is focused.
  useEffect(() => {
    const panel = panelRef.current
    if (!panel) return
    const stop = (event: Event) => event.stopPropagation()
    panel.addEventListener("keydown", stop)
    panel.addEventListener("keyup", stop)
    panel.addEventListener("keypress", stop)
    return () => {
      panel.removeEventListener("keydown", stop)
      panel.removeEventListener("keyup", stop)
      panel.removeEventListener("keypress", stop)
    }
  }, [isOpen])

  useEffect(() => {
    if (isOpen) searchRef.current?.focus()
  }, [isOpen])

  useEffect(() => {
    setSelected((current) => Math.min(current, Math.max(0, results.length - 1)))
  }, [results.length])

  useEffect(() => {
    const item = listRef.current?.children[selected] as HTMLElement | undefined
    item?.scrollIntoView?.({ block: "nearest" })
  }, [selected])

  if (!state) return null

  const handleKeyDown = (event: React.KeyboardEvent) => {
    switch (event.key) {
      case "ArrowDown":
        event.preventDefault()
        setSelected((current) => moveSelection(current, 1, results.length))
        break
      case "ArrowUp":
        event.preventDefault()
        setSelected((current) => moveSelection(current, -1, results.length))
        break
      case "Enter":
        event.preventDefault()
        insert(results[selected])
        break
      case "Escape":
        event.preventDefault()
        close({ restoreSlash: true })
        break
      default:
    }
  }

  const openManager = () => {
    setState(null)
    globalThis.dispatchEvent(new CustomEvent("gemfolders-organizer-open-sidebar"))
    globalThis.dispatchEvent(
      new CustomEvent(SELECT_SIDEBAR_TAB_EVENT, { detail: { tab: "prompts" } })
    )
  }

  const listboxId = "gemfolders-prompt-picker-list"

  return (
    <div
      className="organizer-fixed organizer-inset-0"
      style={{ zIndex: 2147483600 }}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) close()
      }}>
      <div
        ref={panelRef}
        role="dialog"
        aria-label={t("prompts")}
        className="organizer-fixed organizer-flex organizer-flex-col organizer-overflow-hidden organizer-rounded-xl organizer-border organizer-border-border-default organizer-bg-bg-surface organizer-text-text-primary organizer-shadow-2xl"
        style={{ ...panelPosition(state.rect), maxHeight: PANEL_MAX_HEIGHT }}
        onKeyDown={handleKeyDown}>
        <div className="organizer-flex organizer-items-center organizer-gap-2 organizer-border-b organizer-border-border-default organizer-px-3 organizer-py-2">
          <MessageSquareText size={16} className="organizer-shrink-0 organizer-text-text-secondary" />
          <input
            ref={searchRef}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setSelected(0)
            }}
            placeholder={t("searchPrompts")}
            role="combobox"
            aria-expanded="true"
            aria-controls={listboxId}
            aria-activedescendant={results[selected] ? `gf-prompt-${results[selected].id}` : undefined}
            className="organizer-w-full organizer-bg-transparent organizer-text-sm organizer-outline-none placeholder:organizer-text-text-placeholder"
          />
        </div>

        {results.length === 0 ? (
          <div className="organizer-px-4 organizer-py-6 organizer-text-center organizer-text-sm organizer-text-text-secondary">
            {prompts.length === 0 ? t("noPrompts") : t("noResults")}
          </div>
        ) : (
          <ul
            ref={listRef}
            id={listboxId}
            role="listbox"
            className="organizer-flex-1 organizer-overflow-y-auto organizer-py-1">
            {results.map((prompt, index) => (
              <li
                key={prompt.id}
                id={`gf-prompt-${prompt.id}`}
                role="option"
                aria-selected={index === selected}
                onMouseEnter={() => setSelected(index)}
                onMouseDown={(event) => {
                  event.preventDefault()
                  insert(prompt)
                }}
                className={`organizer-cursor-pointer organizer-px-3 organizer-py-2 ${
                  index === selected ? "organizer-bg-bg-surface-hover" : ""
                }`}>
                <div className="organizer-flex organizer-items-center organizer-gap-2">
                  <span className="organizer-truncate organizer-text-sm organizer-font-medium">
                    {prompt.title}
                  </span>
                  {prompt.folder && (
                    <span className="organizer-shrink-0 organizer-rounded-full organizer-bg-bg-card organizer-px-2 organizer-text-[11px] organizer-text-text-secondary">
                      {prompt.folder}
                    </span>
                  )}
                </div>
                <p className="organizer-truncate organizer-text-xs organizer-text-text-muted">
                  {promptPreview(prompt.text)}
                </p>
              </li>
            ))}
          </ul>
        )}

        <div className="organizer-flex organizer-items-center organizer-justify-between organizer-border-t organizer-border-border-default organizer-px-3 organizer-py-1.5 organizer-text-[11px] organizer-text-text-muted">
          <span>{t("promptPickerHint")}</span>
          <button
            type="button"
            onClick={openManager}
            className="organizer-text-text-secondary hover:organizer-text-text-primary">
            {t("managePrompts")}
          </button>
        </div>
      </div>
    </div>
  )
}

export default PromptPicker
