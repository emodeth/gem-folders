import { Pencil, Plus, SquareSlash } from "lucide-react"
import React, { useMemo, useState } from "react"
import toast from "react-hot-toast"

import { useModal } from "~context/ModalContext"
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
  type SavedPrompt
} from "~lib/prompts"
import { useSearchTracking } from "~lib/useSearchTracking"
import { toAnchorRect } from "~lib/utils"

import EmptyState from "./EmptyState"
import Tooltip from "./Tooltip"
import { Button } from "./ui/Button"
import { Input } from "./ui/Input"

const isMac = () => /Mac|iPhone|iPad/i.test(globalThis.navigator?.platform || "")

const PromptsTab: React.FC = () => {
  const { t } = useI18n()
  const { onOpen } = useModal()
  const { prompts, isLoading } = usePrompts()
  const { canCreatePrompt, showPaywall } = useTierLimits()
  const [searchTerm, setSearchTerm] = useState("")
  const [selectedFolder, setSelectedFolder] = useState<string | null>(null)

  const folders = useMemo(() => listPromptFolders(prompts), [prompts])
  // The selected folder disappears once its last prompt is moved or deleted.
  const folderFilter =
    selectedFolder && folders.includes(selectedFolder) ? selectedFolder : null
  const filtered = useMemo(() => {
    const inFolder = folderFilter
      ? prompts.filter((p) => p.folder?.toLowerCase() === folderFilter.toLowerCase())
      : prompts
    return searchPrompts(inFolder, searchTerm)
  }, [prompts, folderFilter, searchTerm])
  useSearchTracking(searchTerm, filtered.length)

  const handleCreate = (e: React.MouseEvent) => {
    if (!canCreatePrompt()) {
      showPaywall("prompt limit")
      return
    }
    onOpen("prompt", { anchorRect: toAnchorRect(e.currentTarget) })
  }

  const handleInsert = (prompt: SavedPrompt) => {
    const input = findPromptInput()
    if (!input) {
      toast.error(t("promptBoxNotFound"))
      return
    }
    insertTextIntoPromptBox(input, prompt.text)
  }

  const chipClass = (active: boolean) =>
    `organizer-max-w-full organizer-truncate organizer-rounded-full organizer-px-2.5 organizer-py-0.5 organizer-text-xs organizer-transition-colors ${
      active
        ? "organizer-bg-bg-surface-hover organizer-text-text-primary"
        : "organizer-text-text-secondary hover:organizer-text-text-primary"
    }`

  const renderContent = () => {
    if (isLoading) {
      return (
        <div className="organizer-flex organizer-items-center organizer-justify-center organizer-flex-1">
          <div className="organizer-animate-spin organizer-w-6 organizer-h-6 organizer-border-2 organizer-border-blue-500 organizer-border-t-transparent organizer-rounded-full" />
        </div>
      )
    }

    if (prompts.length === 0) {
      return (
        <EmptyState
          icon={<SquareSlash size={24} />}
          title={t("noPrompts")}
          description={t("promptHelp", { shortcut: formatPromptShortcut(isMac()) })}
          action={
            <Button
              variant="primary"
              onClick={handleCreate}
              className="organizer-flex organizer-items-center organizer-gap-1.5">
              <Plus size={14} />
              {t("newPrompt")}
            </Button>
          }
        />
      )
    }

    if (filtered.length === 0) {
      return (
        <EmptyState
          icon={<SquareSlash size={24} />}
          title={t("noResults")}
          description={t("tryDifferentSearch")}
        />
      )
    }

    return (
      <ul className="organizer-flex organizer-flex-col organizer-gap-1 organizer-flex-1 organizer-overflow-y-auto organizer-overflow-x-hidden">
        {filtered.map((prompt) => (
          <li
            key={prompt.id}
            className="organizer-flex organizer-items-center organizer-shrink-0 organizer-pr-1 organizer-rounded-md organizer-bg-bg-input hover:organizer-bg-bg-input-focus organizer-transition-all organizer-duration-200">
            <button
              type="button"
              aria-label={`${t("insertPrompt")}: ${prompt.title}`}
              onClick={() => handleInsert(prompt)}
              className="organizer-flex organizer-min-w-0 organizer-flex-1 organizer-items-center organizer-gap-2.5 organizer-py-1.5 organizer-pl-2 organizer-text-left organizer-text-text-primary">
              <SquareSlash size={16} className="organizer-shrink-0 organizer-text-primary" />
              <span className="organizer-min-w-0 organizer-flex-1">
                <span className="organizer-flex organizer-items-baseline organizer-gap-2">
                  <span className="organizer-min-w-0 organizer-flex-1 organizer-truncate organizer-text-sm organizer-font-semibold">
                    {prompt.title}
                  </span>
                  {prompt.folder && !folderFilter && (
                    <span className="organizer-max-w-[90px] organizer-shrink-0 organizer-truncate organizer-text-xs organizer-text-text-muted">
                      {prompt.folder}
                    </span>
                  )}
                </span>
                <span className="organizer-block organizer-truncate organizer-text-xs organizer-text-text-muted">
                  {promptPreview(prompt.text)}
                </span>
              </span>
            </button>
            <Tooltip text={t("editPrompt")} position="left">
              <button
                type="button"
                aria-label={t("editPrompt")}
                onClick={(e) =>
                  onOpen("prompt", {
                    promptId: prompt.id,
                    anchorRect: toAnchorRect(e.currentTarget)
                  })
                }
                className="organizer-ml-1 organizer-shrink-0 organizer-rounded-full organizer-p-1 organizer-text-text-primary organizer-transition-colors hover:organizer-bg-bg-hover">
                <Pencil size={14} />
              </button>
            </Tooltip>
          </li>
        ))}
      </ul>
    )
  }

  return (
    <div className="organizer-flex organizer-flex-col organizer-h-full">
      <div className="organizer-flex organizer-items-center organizer-gap-2 organizer-mb-3">
        <Input
          type="text"
          placeholder={t("searchPrompts")}
          variant="ghost"
          size="sm"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
        <Tooltip text={t("newPrompt")} position="bottom" align="end">
          <Button
            variant="icon"
            aria-label={t("newPrompt")}
            onClick={handleCreate}
            className="organizer-shrink-0 organizer-text-text-secondary hover:organizer-text-text-folder-hover">
            <Plus size={16} />
          </Button>
        </Tooltip>
      </div>

      {folders.length > 0 && (
        <div className="organizer-flex organizer-flex-wrap organizer-gap-1 organizer-mb-3">
          <button
            type="button"
            className={chipClass(folderFilter === null)}
            onClick={() => setSelectedFolder(null)}>
            {t("allPrompts")}
          </button>
          {folders.map((name) => (
            <button
              type="button"
              key={name}
              className={chipClass(folderFilter === name)}
              onClick={() => setSelectedFolder(folderFilter === name ? null : name)}>
              {name}
            </button>
          ))}
        </div>
      )}

      {renderContent()}

      {prompts.length > 0 && (
        <p className="organizer-shrink-0 organizer-pt-3 organizer-text-center organizer-text-xs organizer-text-text-muted">
          {t("promptUseHint", { shortcut: formatPromptShortcut(isMac()) })}
        </p>
      )}
    </div>
  )
}

export default PromptsTab
