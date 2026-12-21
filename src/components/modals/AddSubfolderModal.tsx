import React, { useLayoutEffect, useRef, useState } from "react"
import toast from "react-hot-toast"

import { truncateText } from "~lib/utils"

import { useFolder } from "../../context/FolderContext"
import { useModal } from "../../context/ModalContext"
import { useTierLimits } from "../../context/TierLimitsContext"
import { Button } from "../ui/Button"
import { Input } from "../ui/Input"
import { useI18n } from "~lib/i18n"
import { POPOVER_SURFACE } from "./ModalShell"

const AddSubfolderModal: React.FC = () => {
  const { onClose, data } = useModal()
  const { onCreate, closeContextMenu } = useFolder()
  const {
    canCreateFolder,
    canCreateSubfolder,
    showPaywall,
    showSignInPaywall,
    isLoggedIn
  } = useTierLimits()
  const [folderName, setFolderName] = useState("")
  const { t } = useI18n()
  const [position, setPosition] = useState({ top: 0, left: 0 })
  const [isPositioned, setIsPositioned] = useState(false)
  const modalRef = useRef<HTMLDivElement>(null)

  const { buttonRect, parentId } = data || {}

  useLayoutEffect(() => {
    if (modalRef.current && buttonRect) {
      const modalRect = modalRef.current.getBoundingClientRect()
      const modalWidth = modalRect.width || 215
      const modalHeight = modalRect.height || 150
      const gap = 6

      let newLeft = buttonRect.left - modalWidth - gap
      let newTop = buttonRect.top

      if (newLeft < 10) {
        newLeft = buttonRect.right + gap
      }

      if (newTop + modalHeight > window.innerHeight - 10) {
        newTop = window.innerHeight - modalHeight - 10
      }

      newTop = Math.max(10, newTop)
      newLeft = Math.max(10, newLeft)

      setPosition({ top: newTop, left: newLeft })
      setIsPositioned(true)
    }
  }, [buttonRect])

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

    if (parentId && !canCreateSubfolder(parentId)) {
      if (!isLoggedIn) {
        showSignInPaywall("subfolder limit")
      } else {
        showPaywall("subfolder limit")
      }
      return
    }

    await onCreate({
      name: folderName,
      type: "folder",
      parentId: parentId || null,
      index: 0
    })
    toast.success(t("subfolderCreated", { name: truncateText(folderName) }))
    closeContextMenu()
    onClose()
  }

  const style: React.CSSProperties = {
    position: "fixed",
    top: position.top,
    left: position.left,
    margin: 0,
    zIndex: 999999,
    visibility: isPositioned ? "visible" : "hidden"
  }

  return (
    <div
      ref={modalRef}
      style={style}
      className={`organizer-w-[215px] organizer-p-3 modal-animate-fade ${POPOVER_SURFACE}`}
      onClick={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}>
      <form onSubmit={handleSubmit}>
        <Input
          type="text"
          placeholder={t("newFolder")}
          value={folderName}
          onChange={(e) => setFolderName(e.target.value)}
          variant="ghost"
          size="sm"
          className="organizer-mb-2"
          autoFocus
        />
        <Button
          type="submit"
          className="organizer-w-full">
          {t("addSubfolder")}
        </Button>
      </form>
    </div>
  )
}

export default AddSubfolderModal
