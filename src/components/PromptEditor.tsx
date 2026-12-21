import React, { useEffect, useId, useRef, useState } from "react"

import { useI18n } from "~lib/i18n"
import {
  normalizePromptInput,
  PROMPT_FOLDER_MAX,
  PROMPT_TEXT_MAX,
  PROMPT_TITLE_MAX,
  type PromptInput,
  type SavedPrompt
} from "~lib/prompts"

import { Button } from "./ui/Button"
import { Input } from "./ui/Input"

interface PromptEditorProps {
  prompt?: SavedPrompt
  folders: string[]
  onSave: (input: PromptInput) => Promise<void> | void
  onCancel: () => void
  onDelete?: () => Promise<void> | void
}

const PromptEditor: React.FC<PromptEditorProps> = ({
  prompt,
  folders,
  onSave,
  onCancel,
  onDelete
}) => {
  const { t } = useI18n()
  const listId = useId()
  const [title, setTitle] = useState(prompt?.title ?? "")
  const [folder, setFolder] = useState(prompt?.folder ?? "")
  const [text, setText] = useState(prompt?.text ?? "")
  const [error, setError] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const titleRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    titleRef.current?.focus()
  }, [])

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    const result = normalizePromptInput({ title, text, folder })
    if (result.ok === false) {
      setError(t(result.error === "titleRequired" ? "promptTitleRequired" : "promptTextRequired"))
      return
    }
    setIsSaving(true)
    try {
      await onSave(result.value)
    } finally {
      setIsSaving(false)
    }
  }

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "Escape") {
      event.stopPropagation()
      onCancel()
    }
    if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
      void handleSubmit(event as unknown as React.FormEvent)
    }
  }

  const labelClass =
    "organizer-text-xs organizer-font-medium organizer-text-text-secondary organizer-mb-1 organizer-block"

  return (
    <form
      onSubmit={handleSubmit}
      onKeyDown={handleKeyDown}
      className="organizer-flex organizer-flex-col organizer-gap-3 organizer-rounded-lg organizer-bg-bg-card organizer-p-3 organizer-mb-3">
      <h3 className="organizer-text-sm organizer-font-semibold organizer-text-text-primary">
        {prompt ? t("editPrompt") : t("newPrompt")}
      </h3>
      <label>
        <span className={labelClass}>{t("promptTitle")}</span>
        <Input
          ref={titleRef}
          value={title}
          maxLength={PROMPT_TITLE_MAX}
          placeholder={t("promptTitlePlaceholder")}
          onChange={(e) => {
            setTitle(e.target.value)
            setError(null)
          }}
        />
      </label>
      <label>
        <span className={labelClass}>{t("promptFolder")}</span>
        <Input
          value={folder}
          maxLength={PROMPT_FOLDER_MAX}
          list={listId}
          placeholder={t("promptFolderPlaceholder")}
          onChange={(e) => setFolder(e.target.value)}
        />
        <datalist id={listId}>
          {folders.map((name) => (
            <option key={name} value={name} />
          ))}
        </datalist>
      </label>
      <label>
        <span className={labelClass}>{t("promptText")}</span>
        <textarea
          value={text}
          maxLength={PROMPT_TEXT_MAX}
          rows={6}
          placeholder={t("promptTextPlaceholder")}
          onChange={(e) => {
            setText(e.target.value)
            setError(null)
          }}
          className="organizer-w-full organizer-resize-y organizer-rounded-lg organizer-bg-bg-input focus:organizer-bg-bg-input-focus organizer-px-4 organizer-py-2.5 organizer-text-sm organizer-text-text-primary organizer-outline-none placeholder:organizer-text-text-placeholder"
        />
      </label>
      {error && (
        <p role="alert" className="organizer-text-xs organizer-text-red-500">
          {error}
        </p>
      )}
      <div className="organizer-flex organizer-items-center organizer-gap-2">
        {onDelete &&
          (confirmDelete ? (
            <Button
              type="button"
              variant="destructive"
              onClick={() => void onDelete()}>
              {t("confirmDeletePrompt")}
            </Button>
          ) : (
            <Button type="button" variant="cancel" onClick={() => setConfirmDelete(true)}>
              {t("delete")}
            </Button>
          ))}
        <div className="organizer-ml-auto organizer-flex organizer-gap-2">
          <Button type="button" variant="cancel" onClick={onCancel}>
            {t("cancel")}
          </Button>
          <Button type="submit" variant="surface" disabled={isSaving}>
            {t("save")}
          </Button>
        </div>
      </div>
    </form>
  )
}

export default PromptEditor
