import React, { useState, useMemo } from "react";
import toast from "react-hot-toast";
import { FolderPlus } from "lucide-react";
import { useModal } from "~context/ModalContext";
import { useFolder } from "~context/FolderContext";
import { useTierLimits } from "~context/TierLimitsContext";
import { isLightColor } from "~constants/colors";
import type { Folder as FolderType } from "~lib/storage";
import { Input } from "../ui/Input";
import { Button } from "../ui/Button";
import { truncateText } from "~lib/utils";
import Tooltip from "../Tooltip";
import { ModalCard, ModalHeader } from "./ModalShell";
import { useI18n } from "~lib/i18n";

interface AddToFolderItemProps {
  folder: FolderType;
  onSelect: (id: string) => void;
}

const AddToFolderItem: React.FC<AddToFolderItemProps> = ({
  folder,
  onSelect,
}) => {
  const { t } = useI18n();
  const bgColor = folder.color || "#4e8ff8";
  const itemCount = folder.children?.length || 0;
  const textColor = isLightColor(bgColor) ? "#1f1f1f" : "#fff";

  return (
    <div
      className="organizer-group organizer-flex organizer-items-center organizer-justify-between organizer-px-2 organizer-cursor-pointer organizer-rounded-md organizer-transition-opacity organizer-mb-1 hover:organizer-opacity-90 organizer-h-7"
      style={{ backgroundColor: bgColor }}
      onClick={() => onSelect(folder.id)}
    >
      <span
        className="organizer-text-sm organizer-font-semibold organizer-truncate organizer-text-text-folder group-hover:organizer-text-text-folder-hover organizer-transition-colors"
        style={{ color: textColor }}
      >
        {folder.name}
      </span>
      <span
        className="organizer-text-xs organizer-shrink-0 organizer-ml-2 organizer-font-semibold organizer-text-text-folder group-hover:organizer-text-text-folder-hover organizer-transition-colors"
        style={{ color: textColor }}
      >
        {itemCount} {t(itemCount === 1 ? "item" : "items")}
      </span>
    </div>
  );
};

const AddToFolderModal: React.FC = () => {
  const { t } = useI18n();
  const { onClose, data } = useModal();
  const { folders, onAddChatsToFolder, onCreate } = useFolder();
  const { canCreateFolder, showPaywall, showSignInPaywall, isLoggedIn } = useTierLimits();
  const { chatId, chatTitle, chatUrl } = data || {};

  const [searchQuery, setSearchQuery] = useState("");
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [folderName, setFolderName] = useState("");

  const flattenFolders = (folderList: FolderType[]): FolderType[] => {
    return folderList.flatMap((item) => {
      if (item.type === "folder") {
        const subfolders = item.children?.filter((c) => c.type === "folder") || [];
        return [item, ...flattenFolders(subfolders)];
      }
      return [];
    });
  };

  const allFlatFolders = useMemo(() => {
    return flattenFolders(folders);
  }, [folders]);

  const filteredFolders = useMemo(() => {
    if (!searchQuery) return allFlatFolders;
    return allFlatFolders.filter((folder) =>
      folder.name.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [allFlatFolders, searchQuery]);

  const handleSelectFolder = async (folderId: string) => {
    if (!chatId) return;

    try {
      await onAddChatsToFolder(folderId, [{
        id: chatId,
        title: chatTitle || t("untitledChat"),
        url: chatUrl || `https://gemini.google.com/app/${chatId}`
      }]);
      const targetFolder = allFlatFolders.find(f => f.id === folderId);
      toast.success(`Added to "${truncateText(targetFolder?.name || 'folder')}"`);
      onClose();
    } catch (error) {
      console.error("Failed to add chat to folder:", error);
      toast.error("Failed to add to folder");
    }
  };

  const handleToggleCreateForm = () => {
    if (!canCreateFolder()) {
      if (!isLoggedIn) {
        showSignInPaywall("folder limit");
      } else {
        showPaywall("folder limit");
      }
      return;
    }
    setShowCreateForm((prev) => !prev);
    setFolderName("");
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!folderName.trim()) return;

    await onCreate({
      name: folderName,
      type: "folder",
      parentId: null,
      index: 0,
    });
    toast.success(`Folder "${truncateText(folderName)}" created`);
    setShowCreateForm(false);
    setFolderName("");
  };

  return (
    <ModalCard
      className="organizer-w-[400px] organizer-flex organizer-flex-col"
      style={{ maxHeight: "70vh" }}
    >
      <ModalHeader
        icon={<FolderPlus size={16} />}
        title={
          <>
            {t("addToFolder")}: "{chatTitle || t("untitledChat")}"
          </>
        }
        onClose={onClose}
      />

      <div className="organizer-px-4 organizer-pb-3">
        <div className="organizer-flex organizer-items-center organizer-gap-2">
          <Input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t("filterFolders")}
            variant="ghost"
            size="sm"
            autoFocus={!showCreateForm}
          />
          <Tooltip text={t("createFolder")} position="top" align="end">
            <Button
              variant="icon"
              onClick={handleToggleCreateForm}
              className="organizer-shrink-0 organizer-text-text-secondary hover:organizer-text-text-folder-hover"
            >
              <FolderPlus size={16} />
            </Button>
          </Tooltip>
        </div>

        {showCreateForm && (
          <div className="organizer-mt-2 organizer-bg-bg-input organizer-rounded-lg organizer-p-3">
            <h3 className="organizer-text-text-primary organizer-font-medium organizer-mb-2 organizer-text-sm">
              {t("enterFolderName")}
            </h3>
            <form onSubmit={handleCreateSubmit}>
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
                className="organizer-w-full"
              >
                {t("addFolder")}
              </Button>
            </form>
          </div>
        )}
      </div>

      <div className="organizer-flex-1 organizer-overflow-y-auto organizer-px-4 organizer-pb-3 organizer-min-h-[160px] organizer-max-h-[300px]">
        {filteredFolders.length === 0 ? (
          <div className="organizer-text-center organizer-py-8">
            <p className="organizer-text-text-secondary organizer-text-sm">
              {searchQuery ? "No folders match your search." : "No folders available. Create a folder first."}
            </p>
          </div>
        ) : (
          filteredFolders.map((folder) => (
            <AddToFolderItem
              key={folder.id}
              folder={folder}
              onSelect={handleSelectFolder}
            />
          ))
        )}
      </div>
    </ModalCard>
  );
};

export default AddToFolderModal;
