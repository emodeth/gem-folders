import React, { useState, useMemo } from "react";
import toast from "react-hot-toast";
import { MessageSquareText } from "lucide-react";
import { useModal } from "~context/ModalContext";
import { useFolder } from "~context/FolderContext";
import type { Folder as FolderType } from "~lib/storage";
import MoveChatModalItem from "./MoveChatModalItem";
import { Input } from "../ui/Input";
import { ModalCard, ModalHeader } from "./ModalShell";
import { truncateText } from "~lib/utils";
import { useI18n } from "~lib/i18n";

const MoveChatModal: React.FC = () => {
  const { onClose, data } = useModal();
  const { folders } = useFolder();
  // Bulk moves pass `title` (header text) and `excludeIds` (invalid targets).
  const { chatName = "", chatId, currentFolderId, onMove, title, excludeIds } = data || {};
  const { t } = useI18n();

  const [searchQuery, setSearchQuery] = useState("");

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
    const excluded: Set<string> | undefined = excludeIds;
    const flat = flattenFolders(folders);
    return excluded ? flat.filter((folder) => !excluded.has(folder.id)) : flat;
  }, [folders, excludeIds]);

  const filteredFolders = useMemo(() => {
    if (!searchQuery) return allFlatFolders;
    return allFlatFolders.filter((folder) =>
      folder.name.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [allFlatFolders, searchQuery]);

  const handleSelectFolder = async (folderId: string) => {
    if (!chatId || !onMove) return;

    if (folderId === currentFolderId) {
      onClose();
      return;
    }

    const targetFolder = allFlatFolders.find(f => f.id === folderId);
    const moved = await onMove(chatId, folderId);
    if (moved === false) {
      onClose();
      return;
    }
    toast.success(t("movedTo", { name: truncateText(targetFolder?.name || t("folders")) }));
    onClose();
  };

  return (
    <ModalCard
      className="organizer-w-[400px] organizer-flex organizer-flex-col"
      style={{ maxHeight: "70vh" }}
    >
      <ModalHeader
        icon={<MessageSquareText size={16} />}
        title={title || t("moveTo", { name: chatName })}
        onClose={onClose}
      />

      <div className="organizer-px-4 organizer-pb-3">
        <div className="organizer-relative">
          <Input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t("filterFolders")}
            variant="ghost"
            size="sm"
            autoFocus
          />
        </div>
      </div>

      <div className="organizer-flex-1 organizer-overflow-y-auto organizer-px-4 organizer-pb-3 organizer-min-h-[160px] organizer-max-h-[300px]">
        {filteredFolders.length === 0 ? (
          <div className="organizer-text-center organizer-py-8">
            <p className="organizer-text-text-secondary organizer-text-sm">
              {searchQuery ? t("noFoldersMatch") : t("noFoldersAvailable")}
            </p>
          </div>
        ) : (
          filteredFolders.map((folder) => (
            <MoveChatModalItem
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

export default MoveChatModal;
