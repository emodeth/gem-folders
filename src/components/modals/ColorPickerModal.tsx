import React, { useState, useEffect } from "react";
import toast from "react-hot-toast";
import { useModal } from "~context/ModalContext";
import { Button } from "../ui/Button";
import { ModalCard, ModalFooter, ModalHeader } from "./ModalShell";
import { isLightColor, PRESET_COLORS } from "../../constants/colors";
import { useI18n } from "~lib/i18n";

const ColorPickerModal: React.FC = () => {
  const { onClose, data } = useModal();
  const { t } = useI18n();
  const { folderId, folderName, currentColor = "#1976d2", itemCount = 0, onChangeColor } = data || {};

  const [selectedColor, setSelectedColor] = useState(currentColor);

  useEffect(() => {
    setSelectedColor(currentColor);
  }, [currentColor]);


  const handleSave = async () => {
    if (onChangeColor && folderId) {
      await onChangeColor(folderId, selectedColor);
    }
    toast.success(t("folderColorUpdated"));
    onClose();
  };

  return (
    <ModalCard className="organizer-w-[440px]">
      <ModalHeader title={t("changeFolderColor")} onClose={onClose} />

      <div className="organizer-px-4 organizer-pb-2">
        <div className="organizer-mb-3">
          <span className="organizer-block organizer-text-xs organizer-font-medium organizer-text-text-secondary organizer-mb-1">{t("preview")}</span>
          <div
            className="organizer-w-full organizer-h-7 organizer-px-2 organizer-rounded-md organizer-flex organizer-items-center organizer-justify-between organizer-text-text-folder"
            style={{
              backgroundColor: selectedColor,
              color: isLightColor(selectedColor) ? "#1f1f1f" : "#fff"
            }}
          >
            <div className="organizer-font-semibold organizer-text-sm">{folderName || t("folderName")}</div>
            {itemCount ? (
              <span className="organizer-text-xs organizer-font-semibold organizer-opacity-90">
                {itemCount} {t(itemCount === 1 ? "item" : "items")}
              </span>
            ) : null}
          </div>
        </div>

        <div className="organizer-h-px organizer-bg-border-subtle organizer-mb-3" />

        <div className="organizer-grid organizer-grid-cols-10 organizer-gap-x-1 organizer-gap-y-3">
          {PRESET_COLORS.map((group, groupIndex) => (
            <div key={`color-group-${groupIndex}`} className="organizer-flex organizer-flex-col organizer-gap-[2px]">
              {group.map((color) => (
                <button
                  key={color}
                  className={`organizer-w-full organizer-h-5 organizer-rounded-sm organizer-border organizer-border-border-subtle organizer-transition-all ${selectedColor === color
                    ? "organizer-ring-2 organizer-ring-text-primary organizer-ring-offset-1 organizer-ring-offset-bg-popover"
                    : "hover:organizer-opacity-80"
                    }`}
                  style={{ backgroundColor: color }}
                  onClick={() => setSelectedColor(color)}
                  title={color}
                  type="button"
                />
              ))}
            </div>
          ))}
        </div>
      </div>

      <ModalFooter>
        <Button variant="cancel" onClick={onClose}>
          {t("cancel")}
        </Button>
        <Button onClick={handleSave}>
          {t("save")}
        </Button>
      </ModalFooter>
    </ModalCard>
  );
};

export default ColorPickerModal;
