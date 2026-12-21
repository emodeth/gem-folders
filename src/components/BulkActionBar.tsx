import { FolderInput, FolderMinus, X } from "lucide-react"
import React, { createContext, useContext } from "react"
import toast from "react-hot-toast"

import { useFolder } from "~context/FolderContext"
import { useModal } from "~context/ModalContext"
import { useTierLimits } from "~context/TierLimitsContext"
import { invalidMoveTargets, summarizeSelection } from "~lib/bulkActions"
import { useI18n } from "~lib/i18n"

import Tooltip from "./Tooltip"

/** Multi-select state shared by the folder tree rows. */
export interface BulkSelectionState {
  /** True after a Shift/Ctrl/Cmd click; plain clicks leave bulk mode. */
  active: boolean
  /** `reset` clears the invisible single selection left by plain clicks. */
  enter: (reset?: boolean) => void
  exit: () => void
}

export const BulkSelectionContext = createContext<BulkSelectionState>({
  active: false,
  enter: () => undefined,
  exit: () => undefined
})

export const useBulkSelection = () => useContext(BulkSelectionContext)

interface BulkActionBarProps {
  selectedIds: string[]
  onClear: () => void
}

/** Pro: visible to everyone, the actions open the paywall for free users. */
const BulkActionBar: React.FC<BulkActionBarProps> = ({ selectedIds, onClear }) => {
  const { t } = useI18n()
  const { folders, onBulkMove, onRemoveChats } = useFolder()
  const { onOpen } = useModal()
  const { hasUnlimitedAccess, showPaywall } = useTierLimits()

  const summary = summarizeSelection(folders, selectedIds)
  const removable = summary.chatIdsInFolders.length

  const requirePro = () => {
    if (hasUnlimitedAccess) return true
    showPaywall("pro feature")
    return false
  }

  const handleMove = () => {
    if (!requirePro()) return
    onOpen("moveChatModal", {
      chatId: "bulk-selection",
      title: t("bulkMoveTo", { count: summary.total }),
      excludeIds: invalidMoveTargets(folders, selectedIds),
      onMove: async (_id: string, targetFolderId: string) => {
        const moved = await onBulkMove(selectedIds, targetFolderId)
        if (moved) onClear()
        return moved
      }
    })
  }

  const handleRemove = async () => {
    if (!requirePro()) return
    if (removable === 0) {
      toast(t("bulkRemoveChatsOnly"))
      return
    }
    await onRemoveChats(summary.chatIdsInFolders)
    toast.success(t("bulkRemoved", { count: removable }))
    onClear()
  }

  const buttonClass =
    "organizer-flex organizer-items-center organizer-gap-1 organizer-rounded-md organizer-px-2 organizer-py-1 organizer-text-xs organizer-font-medium organizer-text-text-primary hover:organizer-bg-bg-surface-hover disabled:organizer-opacity-40"

  return (
    <div
      role="toolbar"
      aria-label={t("bulkSelected", { count: summary.total })}
      className="organizer-sticky organizer-top-0 organizer-z-10 organizer-mb-2 organizer-flex organizer-items-center organizer-gap-1 organizer-rounded-lg organizer-bg-bg-card organizer-px-2 organizer-py-1.5 organizer-shadow-sm modal-animate-fade">
      <span className="organizer-text-xs organizer-font-semibold organizer-text-text-primary organizer-mr-auto organizer-pl-1">
        {t("bulkSelected", { count: summary.total })}
      </span>
      <button type="button" className={buttonClass} onClick={handleMove}>
        <FolderInput size={14} />
        {t("bulkMove")}
      </button>
      <button
        type="button"
        className={buttonClass}
        onClick={handleRemove}
        title={removable === 0 ? t("bulkRemoveChatsOnly") : undefined}>
        <FolderMinus size={14} />
        {t("bulkRemove")}
      </button>
      <Tooltip text={t("bulkClear")} position="bottom">
        <button
          type="button"
          aria-label={t("bulkClear")}
          className="organizer-rounded-md organizer-p-1 organizer-text-text-secondary hover:organizer-text-text-primary"
          onClick={onClear}>
          <X size={14} />
        </button>
      </Tooltip>
    </div>
  )
}

export default BulkActionBar
