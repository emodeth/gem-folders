import React, { useEffect, useId, useMemo, useState } from "react"
import toast from "react-hot-toast"

import { useI18n } from "~lib/i18n"
import {
  listPromptFolders,
  normalizePromptInput,
  PROMPT_FOLDER_MAX,
  PROMPT_TEXT_MAX,
  PROMPT_TITLE_MAX
} from "~lib/prompts"

import { useModal } from "../../context/ModalContext"
import { usePrompts } from "../../context/PromptContext"
import { useTierLimits } from "../../context/TierLimitsContext"
import { Button } from "../ui/Button"
import { Input } from "../ui/Input"
import AnchoredPopover from "./AnchoredPopover"

const EMPTY_DRAFT = { title: "", text: "", folder: "" }

// Clicking outside closes the popover, so an unsaved new prompt is kept here
// and restored the next time it opens.
let newPromptDraft = EMPTY_DRAFT

/** Create or edit a saved prompt (pass `promptId` to edit). */
const PromptModal: React.FC = () => {
  const { data, onClose } = useModal()
  const { t } = useI18n()
  const { prompts, createPrompt, editPrompt, deletePrompt } = usePrompts()
  const { canCreatePrompt, showPaywall } = useTierLimits()
  const folderListId = useId()

  const prompt = data?.promptId
    ? prompts.find((item) => item.id === data.promptId)
    : undefined
  const isEditing = !!data?.promptId
  const folders = useMemo(() => listPromptFolders(prompts), [prompts])

  const [draft, setDraft] = useState(() =>
    prompt
      ? { title: prompt.title, text: prompt.text, folder: prompt.folder ?? "" }
      : newPromptDraft
  )
  const [error, setError] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  useEffect(() => {
    if (!isEditing) newPromptDraft = draft
  }, [draft, isEditing])

  const update = (change: Partial<typeof EMPTY_DRAFT>) => {
    setDraft((current) => ({ ...current, ...change }))
    setError(null)
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (isSaving) return
    const result = normalizePromptInput(draft)
    if (result.ok === false) {
      setError(t(result.error === "titleRequired" ? "promptTitleRequired" : "promptTextRequired"))
      return
    }
    // Re-check: the limit may have been reached in another tab.
    if (!isEditing && !canCreatePrompt()) {
      showPaywall("prompt limit")
      return
    }
    setIsSaving(true)
    try {
      if (isEditing) {
        await editPrompt(data.promptId, result.value)
      } else {
        await createPrompt(result.value)
        newPromptDraft = EMPTY_DRAFT
      }
      toast.success(t("promptSaved"))
      onClose()
    } catch {
      toast.error(t("promptSaveFailed"))
      setIsSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!confirmDelete) {
      setConfirmDelete(true)
      return
    }
    await deletePrompt(data.promptId)
    toast.success(t("promptDeleted"))
    onClose()
  }

  return (
    <AnchoredPopover width={280}>
      <h3 className="organizer-text-text-primary organizer-font-medium organizer-mb-2 organizer-text-sm">
        {isEditing ? t("editPrompt") : t("newPrompt")}
      </h3>
      <form
        onSubmit={handleSubmit}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) void handleSubmit(e)
        }}
        className="organizer-flex organizer-flex-col organizer-gap-2">
        <Input
          size="sm"
          autoFocus
          value={draft.title}
          maxLength={PROMPT_TITLE_MAX}
          aria-label={t("promptTitle")}
          placeholder={t("promptTitle")}
          onChange={(e) => update({ title: e.target.value })}
        />
        <textarea
          value={draft.text}
          maxLength={PROMPT_TEXT_MAX}
          rows={5}
          aria-label={t("promptText")}
          placeholder={t("promptTextPlaceholder")}
          onChange={(e) => update({ text: e.target.value })}
          className="organizer-block organizer-w-full organizer-resize-none organizer-rounded-lg organizer-bg-bg-input focus:organizer-bg-bg-input-focus organizer-px-3 organizer-py-1.5 organizer-text-sm organizer-font-sans organizer-text-text-primary organizer-outline-none placeholder:organizer-text-text-placeholder organizer-transition-colors"
        />
        <Input
          size="sm"
          value={draft.folder}
          maxLength={PROMPT_FOLDER_MAX}
          list={folderListId}
          aria-label={t("promptFolder")}
          placeholder={t("promptFolder")}
          onChange={(e) => update({ folder: e.target.value })}
        />
        <datalist id={folderListId}>
          {folders.map((name) => (
            <option key={name} value={name} />
          ))}
        </datalist>
        {error && (
          <p role="alert" className="organizer-text-xs organizer-text-danger">
            {error}
          </p>
        )}
        <Button type="submit" disabled={isSaving} className="organizer-w-full">
          {t("save")}
        </Button>
        {isEditing && (
          <Button
            type="button"
            variant={confirmDelete ? "destructive" : "cancel"}
            onClick={() => void handleDelete()}
            className="organizer-w-full">
            {confirmDelete ? t("confirmDeletePrompt") : t("delete")}
          </Button>
        )}
      </form>
    </AnchoredPopover>
  )
}

export default PromptModal
