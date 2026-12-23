import React, { useEffect, useState } from "react"
import toast from "react-hot-toast"

import { truncateText } from "~lib/utils"

import { useFolder } from "../../context/FolderContext"
import { useModal } from "../../context/ModalContext"
import { useTierLimits } from "../../context/TierLimitsContext"
import { Button } from "../ui/Button"
import { Input } from "../ui/Input"
import { useI18n } from "~lib/i18n"
import AnchoredPopover from "./AnchoredPopover"

const CreateFolderModal: React.FC = () => {
  const { onClose, data } = useModal()
  const [folderName, setFolderName] = useState("")
  const { t } = useI18n()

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

  return (
    <AnchoredPopover width={215}>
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
    </AnchoredPopover>
  )
}

export default CreateFolderModal
