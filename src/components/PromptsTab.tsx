import { CornerDownLeft, MessageSquareText, Pencil, Plus } from "lucide-react"
import React, { useMemo, useState } from "react"
import toast from "react-hot-toast"

import { usePrompts } from "~context/PromptContext"
import { useTierLimits } from "~context/TierLimitsContext"
import { findPromptInput } from "~lib/geminiDom"
import { useI18n } from "~lib/i18n"
import { insertTextIntoPromptBox } from "~lib/promptInsert"
import {
  formatPromptShortcut,
  listPromptFolders,
  promptPreview,
  searchPrompts,
  type PromptInput,
  type SavedPrompt
} from "~lib/prompts"
import { useSearchTracking } from "~lib/useSearchTracking"

import PromptEditor from "./PromptEditor"
import Tooltip from "./Tooltip"
import { Button } from "./ui/Button"
import { Input } from "./ui/Input"

const isMac = () => /Mac|iPhone|iPad/i.test(globalThis.navigator?.platform || "")

type EditorState = { mode: "closed" } | { mode: "create" } | { mode: "edit"; id: string }

const PromptsTab: React.FC = () => {
  const { t } = useI18n()
  const { prompts, isLoading, createPrompt, editPrompt, deletePrompt } = usePrompts()
  const { canCreatePrompt, showPaywall, hasUnlimitedAccess, maxPrompts } = useTierLimits()
  const [searchTerm, setSearchTerm] = useState("")
  const [folderFilter, setFolderFilter] = useState<string | null>(null)
  const [editor, setEditor] = useState<EditorState>({ mode: "closed" })

  const folders = useMemo(() => listPromptFolders(prompts), [prompts])
  const filtered = useMemo(() => {
    const inFolder = folderFilter
      ? prompts.filter((p) => p.folder?.toLowerCase() === folderFilter.toLowerCase())
      : prompts
    return searchPrompts(inFolder, searchTerm)
  }, [prompts, folderFilter, searchTerm])
  useSearchTracking(searchTerm, filtered.length)

  const openCreate = () => {
    if (!canCreatePrompt()) {
      showPaywall("prompt limit")
      return
    }
    setEditor({ mode: "create" })
  }

  const handleSave = async (input: PromptInput) => {
    try {
      if (editor.mode === "edit") {
        await editPrompt(editor.id, input)
      } else {
        // Re-check: the limit may have been reached in another tab.
        if (!canCreatePrompt()) {
          showPaywall("prompt limit")
          return
        }
        await createPrompt(input)
      }
      toast.success(t("promptSaved"))
      setEditor({ mode: "closed" })
    } catch {
      toast.error(t("promptSaveFailed"))
    }
  }

  const handleDelete = async (id: string) => {
    await deletePrompt(id)
    toast.success(t("promptDeleted"))
    setEditor({ mode: "closed" })
  }

  const handleInsert = (prompt: SavedPrompt) => {
    const input = findPromptInput()
    if (!input) {
      toast.error(t("promptBoxNotFound"))
      return
    }
    insertTextIntoPromptBox(input, prompt.text)
  }

  const editing =
    editor.mode === "edit" ? prompts.find((p) => p.id === editor.id) : undefined

  const chipClass = (active: boolean) =>
    `organizer-rounded-full organizer-px-2.5 organizer-py-0.5 organizer-text-xs organizer-transition-colors ${
      active
        ? "organizer-bg-bg-surface-hover organizer-text-text-primary"
        : "organizer-text-text-secondary hover:organizer-text-text-primary"
    }`

  return (
    <div className="organizer-flex organizer-flex-col organizer-h-full">
      <div className="organizer-flex organizer-items-center organizer-gap-2 organizer-mb-2">
        <Input
          type="text"
          placeholder={t("searchPrompts")}
          variant="ghost"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
        <Tooltip text={t("newPrompt")} position="bottom">
          <Button variant="icon" aria-label={t("newPrompt")} onClick={openCreate}>
            <Plus size={18} />
          </Button>
        </Tooltip>
      </div>

      {!hasUnlimitedAccess && (
        <p className="organizer-text-xs organizer-text-text-muted organizer-mb-2">
          {t("promptUsage", { count: Math.min(prompts.length, maxPrompts), max: maxPrompts })}
        </p>
      )}

      {folders.length > 0 && (
        <div className="organizer-flex organizer-flex-wrap organizer-gap-1 organizer-mb-3">
          <button
            type="button"
            className={chipClass(folderFilter === null)}
            onClick={() => setFolderFilter(null)}>
            {t("allPrompts")}
          </button>
          {folders.map((name) => (
            <button
              type="button"
              key={name}
              className={chipClass(folderFilter === name)}
              onClick={() => setFolderFilter(folderFilter === name ? null : name)}>
              {name}
            </button>
          ))}
        </div>
      )}

      {editor.mode !== "closed" && (
        <PromptEditor
          key={editor.mode === "edit" ? editor.id : "new"}
          prompt={editing}
          folders={folders}
          onSave={handleSave}
          onCancel={() => setEditor({ mode: "closed" })}
          onDelete={editing ? () => handleDelete(editing.id) : undefined}
        />
      )}

      {isLoading ? (
        <div className="organizer-flex organizer-items-center organizer-justify-center organizer-flex-1">
          <div className="organizer-animate-spin organizer-w-6 organizer-h-6 organizer-border-2 organizer-border-blue-500 organizer-border-t-transparent organizer-rounded-full" />
        </div>
      ) : prompts.length === 0 && editor.mode === "closed" ? (
        <div className="organizer-flex organizer-flex-col organizer-items-center organizer-py-8 organizer-text-center organizer-mt-8">
          <div className="organizer-p-2 organizer-rounded-full">
            <MessageSquareText size={24} className="organizer-text-primary/60" />
          </div>
          <h3 className="organizer-text-sm organizer-font-medium organizer-mb-1 organizer-text-text-primary">
            {t("noPrompts")}
          </h3>
          <p className="organizer-text-xs organizer-text-text-muted organizer-max-w-[240px] organizer-mb-4">
            {t("promptHelp", { shortcut: formatPromptShortcut(isMac()) })}
          </p>
          <Button variant="surface" onClick={openCreate}>
            {t("newPrompt")}
          </Button>
        </div>
      ) : filtered.length === 0 && prompts.length > 0 ? (
        <div className="organizer-text-center organizer-text-sm organizer-text-text-secondary organizer-py-8">
          <p className="organizer-font-medium organizer-text-text-primary">{t("noResults")}</p>
          <p className="organizer-text-xs">{t("tryDifferentSearch")}</p>
        </div>
      ) : (
        <ul className="organizer-flex organizer-flex-col organizer-gap-1 organizer-overflow-y-auto organizer-flex-1">
          {filtered.map((prompt) => (
            <li
              key={prompt.id}
              className="organizer-group organizer-flex organizer-items-start organizer-gap-2 organizer-rounded-lg organizer-px-3 organizer-py-2 hover:organizer-bg-bg-surface-hover">
              <button
                type="button"
                className="organizer-flex-1 organizer-min-w-0 organizer-text-left"
                onClick={() => setEditor({ mode: "edit", id: prompt.id })}>
                <div className="organizer-flex organizer-items-center organizer-gap-2">
                  <span className="organizer-truncate organizer-text-sm organizer-font-medium organizer-text-text-primary">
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
              </button>
              <div className="organizer-flex organizer-shrink-0 organizer-gap-1 organizer-opacity-0 group-hover:organizer-opacity-100 focus-within:organizer-opacity-100">
                <Tooltip text={t("insertPrompt")} position="bottom">
                  <button
                    type="button"
                    aria-label={t("insertPrompt")}
                    className="organizer-rounded organizer-p-1 organizer-text-text-secondary hover:organizer-text-text-primary"
                    onClick={() => handleInsert(prompt)}>
                    <CornerDownLeft size={16} />
                  </button>
                </Tooltip>
                <Tooltip text={t("editPrompt")} position="bottom">
                  <button
                    type="button"
                    aria-label={t("editPrompt")}
                    className="organizer-rounded organizer-p-1 organizer-text-text-secondary hover:organizer-text-text-primary"
                    onClick={() => setEditor({ mode: "edit", id: prompt.id })}>
                    <Pencil size={16} />
                  </button>
                </Tooltip>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export default PromptsTab
