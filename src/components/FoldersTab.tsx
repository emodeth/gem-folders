import React from "react";
import { useModal } from "../context/ModalContext";
import { FolderPlus } from "lucide-react";
import { Button } from "./ui/Button";
import { Input } from "./ui/Input";
import FolderTree from "./FolderTree";
import Tooltip from "./Tooltip";
import { useI18n } from "~lib/i18n";

const FoldersTab: React.FC = () => {
  const { onOpen, onClose, isOpen, type } = useModal();
  const [searchTerm, setSearchTerm] = React.useState("");
  const { t } = useI18n();

  const handleCreateFolder = (e: React.MouseEvent) => {
    if (isOpen && type === 'createFolder') {
      onClose();
      return;
    }

    const rect = e.currentTarget.getBoundingClientRect();
    onOpen("createFolder", {
      anchorRect: {
        top: rect.top,
        left: rect.left,
        bottom: rect.bottom,
        right: rect.right,
        width: rect.width,
        height: rect.height,
      }
    });
  };

  return (
    <div className="organizer-flex organizer-flex-col organizer-h-full">
      <div className="organizer-flex organizer-items-center organizer-gap-2 organizer-mb-3">
        <Input
          type="text"
          placeholder={t("search")}
          variant="ghost"
          size="sm"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
        <Tooltip text={t("createFolder")} position="bottom" align="end">
          <Button
            variant="icon"
            onClick={handleCreateFolder}
            className="organizer-shrink-0 organizer-text-text-secondary hover:organizer-text-text-folder-hover"
          >
            <FolderPlus size={16} />
          </Button>
        </Tooltip>
      </div>

      <FolderTree searchTerm={searchTerm} dragWidth={308} />
    </div>
  );
};

export default FoldersTab;
