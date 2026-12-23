import { FolderOpen, FolderPlus } from "lucide-react"
import React from "react"

import { useModal } from "~context/ModalContext"
import { useI18n } from "~lib/i18n"
import { toAnchorRect } from "~lib/utils"

import EmptyState from "./EmptyState"
import { Button } from "./ui/Button"

interface EmptyFoldersProps {
  message?: string
  description?: string
  /** Set when the user has no folders at all (not an empty search). */
  showCreateAction?: boolean
}

const EmptyFolders: React.FC<EmptyFoldersProps> = ({
  message,
  description,
  showCreateAction = false
}) => {
  const { t } = useI18n()
  const { onOpen } = useModal()

  return (
    <EmptyState
      icon={<FolderOpen size={24} />}
      title={message || t("noFolders")}
      description={description || t("folderHelp")}
      action={
        showCreateAction && (
          <Button
            variant="primary"
            onClick={(e) =>
              onOpen("createFolder", { anchorRect: toAnchorRect(e.currentTarget) })
            }
            className="organizer-flex organizer-items-center organizer-gap-1.5">
            <FolderPlus size={14} />
            {t("createFolder")}
          </Button>
        )
      }
    />
  )
}

export default EmptyFolders
