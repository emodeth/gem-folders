import React from "react";
import toast from "react-hot-toast";
import { Folder } from "lucide-react";
import { useModal } from "~context/ModalContext";
import { Button } from "../ui/Button";
import { ModalCard, ModalFooter, ModalHeader } from "./ModalShell";
import { truncateText } from "~lib/utils";
import { useI18n } from "~lib/i18n";

const DeleteFolderModal: React.FC = () => {
  const { onClose, data } = useModal();
  const { folderName = "Folder", itemCount = 0, onDelete } = data || {};
  const { t } = useI18n();

  const handleDelete = () => {
    if (onDelete) {
      onDelete();
    }
    toast.success(t("deleted", { name: truncateText(folderName) }));
    onClose();
  };

  return (
    <ModalCard className="organizer-w-[360px]">
      <ModalHeader
        icon={<Folder size={16} />}
        title={
          <>
            {t("delete")} {folderName} ({itemCount} {t(itemCount === 1 ? "item" : "items")})
          </>
        }
        onClose={onClose}
      />

      <ModalFooter>
        <Button variant="cancel" onClick={onClose}>
          {t("cancel")}
        </Button>
        <Button variant="destructive" onClick={handleDelete}>
          {t("delete")}
        </Button>
      </ModalFooter>
    </ModalCard>
  );
};

export default DeleteFolderModal;

