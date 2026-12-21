import React from 'react';
import { FolderOpen, FolderPlus } from 'lucide-react';
import { useI18n } from '~lib/i18n';
import { useSettings } from '~context/SettingsContext';
import { useModal } from '~context/ModalContext';
import { Button } from './ui/Button';

interface EmptyFoldersProps {
  message?: string;
  description?: string;
  /**
   * Set when the user has no folders at all (not an empty search). After
   * onboarding this shows a stronger "Create your first folder" action.
   */
  showCreateAction?: boolean;
}

const EmptyFolders: React.FC<EmptyFoldersProps> = ({
  message,
  description,
  showCreateAction = false
}) => {
  const { t } = useI18n();
  const { settings } = useSettings();
  const { onOpen } = useModal();

  if (showCreateAction && settings.hasSeenOnboarding) {
    const handleCreateFolder = (e: React.MouseEvent<HTMLButtonElement>) => {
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
      <div className="organizer-flex organizer-flex-col organizer-items-center organizer-justify-center organizer-py-8 organizer-px-4 organizer-w-full organizer-text-text-secondary modal-animate-fade">
        <div className="organizer-bg-bg-surface-hover organizer-p-3 organizer-rounded-full organizer-mb-3">
          <FolderPlus size={28} className="organizer-text-primary" />
        </div>
        <h3 className="organizer-text-base organizer-font-semibold organizer-mb-1 organizer-text-text-primary organizer-text-center">
          {t("createFirstFolder")}
        </h3>
        <p className="organizer-text-xs organizer-text-center organizer-text-text-muted organizer-max-w-[240px] organizer-mb-4">
          {t("createFirstFolderHelp")}
        </p>
        <Button
          variant="primary"
          onClick={handleCreateFolder}
          className="organizer-flex organizer-items-center organizer-gap-2 organizer-px-4 organizer-py-2 organizer-rounded-lg"
        >
          <FolderPlus size={16} />
          {t("createFolder")}
        </Button>
      </div>
    );
  }

  return (
    <div className="organizer-flex organizer-flex-col organizer-items-center organizer-justify-center organizer-py-8 organizer-w-full organizer-text-text-secondary modal-animate-fade">
      <div className="organizer-bg-surface-hover organizer-p-2 organizer-rounded-full ">
        <FolderOpen size={24} className="organizer-text-primary/60" />
      </div>
      <h3 className="organizer-text-sm organizer-font-medium organizer-mb-1 organizer-text-text-primary">
        {message || t("noFolders")}
      </h3>
      <p className="organizer-text-xs organizer-text-center organizer-text-text-muted organizer-max-w-[200px]">
        {description || t("folderHelp")}
      </p>
    </div>
  );
};

export default EmptyFolders;
