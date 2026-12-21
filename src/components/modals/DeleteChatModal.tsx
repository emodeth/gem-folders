import React from "react";
import toast from "react-hot-toast";
import { MessageSquareText } from "lucide-react";
import { useModal } from "~context/ModalContext";
import { Button } from "../ui/Button";
import { ModalCard, ModalFooter, ModalHeader } from "./ModalShell";
import { truncateText } from "~lib/utils";
import { useI18n } from "~lib/i18n";

const DeleteChatModal: React.FC = () => {
  const { onClose, data } = useModal();
  const { chatName = "Chat", onDelete } = data || {};
  const { t } = useI18n();

  const handleDelete = () => {
    if (onDelete) {
      onDelete();
    }
    toast.success(t("removedFromFolder", { name: truncateText(chatName) }));
    onClose();
  };

  return (
    <ModalCard className="organizer-w-[360px]">
      <ModalHeader
        icon={<MessageSquareText size={16} />}
        title={
          <>
            {t("remove")} {chatName}
          </>
        }
        onClose={onClose}
      />

      <ModalFooter>
        <Button variant="cancel" onClick={onClose}>
          {t("cancel")}
        </Button>
        <Button variant="destructive" onClick={handleDelete}>
          {t("remove")}
        </Button>
      </ModalFooter>
    </ModalCard>
  );
};

export default DeleteChatModal;

