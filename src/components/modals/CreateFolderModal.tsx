import React, { useEffect, useState } from "react"
import toast from "react-hot-toast"

import { truncateText } from "~lib/utils"

import { useFolder } from "../../context/FolderContext"
import { useModal } from "../../context/ModalContext"
import { useTierLimits } from "../../context/TierLimitsContext"
import { Button } from "../ui/Button"
import { Input } from "../ui/Input"
import { useI18n } from "~lib/i18n"
import { POPOVER_SURFACE } from "./ModalShell"

const CreateFolderModal: React.FC = () => {
  const { onClose, data } = useModal()
  const [folderName, setFolderName] = useState("")
  const { t } = useI18n()
  const rect = data?.anchorRect

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose()
      }
    }

    document.addEventListener("keydown", handleKeyDown)
    return () => document.removeEventListener("keydown", handleKeyDown)
  }, [onClose])

  const { onCreate } = useFolder()
  const { canCreateFolder, showPaywall, showSignInPaywall, isLoggedIn } =
    useTierLimits()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!folderName.trim()) return

    if (!canCreateFolder()) {
      if (!isLoggedIn) {
        showSignInPaywall("folder limit")
      } else {
        showPaywall("folder limit")
      }
      return
    }

    await onCreate({
      name: folderName,
      type: "folder",
      parentId: data?.parentId || null,
      index: 0
    })
    toast.success(t("folderCreated", { name: truncateText(folderName) }))
    onClose()
  }

  const placement = data?.placement

  const getModalStyle = (): React.CSSProperties => {
    if (!rect) return {}

    if (placement === "right-start") {
      return {
        position: "absolute",
        top: rect.top - 8,
        left: rect.right + 12,
        margin: 0
      }
    }

    return {
      position: "absolute",
      top: rect.bottom + 12,
      left: rect.right - 215,
      margin: 0
    }
  }

  const style = getModalStyle()

  return (
    <div
      style={style}
      onClick={(e) => e.stopPropagation()}
      className={`organizer-w-[215px] organizer-p-3 organizer-relative modal-animate-fade ${POPOVER_SURFACE}`}>
      {rect && (
        <div
          className={`organizer-absolute organizer-w-2.5 organizer-h-2.5 organizer-bg-bg-popover organizer-border-border-subtle organizer-transform organizer-rotate-45 ${
            placement === "right-start"
              ? "organizer-border-b organizer-border-l"
              : "organizer-border-l organizer-border-t"
          }`}
          style={
            placement === "right-start"
              ? {
                  top: `${8 + rect.height / 2 - 5}px`,
                  left: "-6px"
                }
              : {
                  top: "-6px",
                  right: rect.width / 2 - 6
                }
          }
        />
      )}
      <h3 className="organizer-text-text-primary organizer-font-medium organizer-mb-2 organizer-text-sm">
        {t("enterFolderName")}
      </h3>
      <form onSubmit={handleSubmit}>
        <Input
          type="text"
          placeholder={t("newFolder")}
          value={folderName}
          onChange={(e) => setFolderName(e.target.value)}
          variant="default"
          size="sm"
          className="organizer-mb-2"
          autoFocus
        />
        <Button
          type="submit"
          className="organizer-w-full">
          {t("addFolder")}
        </Button>
      </form>
    </div>
  )
}

export default CreateFolderModal
