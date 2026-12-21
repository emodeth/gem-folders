import React, { useState, useEffect } from "react";
import toast from "react-hot-toast";
import { useModal } from "~context/ModalContext";
import { Button } from "../ui/Button";
import { ModalCard, ModalFooter, ModalHeader } from "./ModalShell";
import { Input } from "../ui/Input";
import { truncateText } from "~lib/utils";
import { useI18n } from "~lib/i18n";

const RenameFolderModal: React.FC = () => {
  const { onClose, data } = useModal();
  const { folderName = "", folderId, onRename } = data || {};
  const [newName, setNewName] = useState(folderName);
  const { t } = useI18n();

  useEffect(() => {
    setNewName(folderName);
  }, [folderName]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;

    if (onRename) {
      await onRename(folderId, newName.trim());
    }
    toast.success(t("folderRenamed", { name: truncateText(newName.trim()) }));
    onClose();
  };

  return (
    <ModalCard className="organizer-w-[360px]">
      <ModalHeader title={t("renameFolder")} onClose={onClose} />

      <form onSubmit={handleSubmit}>
        <div className="organizer-px-4 organizer-pb-1">
          <Input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder={t("enterFolderName")}
            variant="ghost"
            size="sm"
            autoFocus
          />
        </div>

        <ModalFooter>
          <Button variant="cancel" type="button" onClick={onClose}>
            {t("cancel")}
          </Button>
          <Button type="submit">
            {t("rename")}
          </Button>
        </ModalFooter>
      </form>
    </ModalCard>
  );
};

export default RenameFolderModal;
