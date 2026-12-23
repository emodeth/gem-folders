import React, { useEffect } from 'react';
import { useModal } from '../context/ModalContext';
import CreateFolderModal from '~components/modals/CreateFolderModal';
import ColorPickerModal from '~components/modals/ColorPickerModal';
import DeleteFolderModal from '~components/modals/DeleteFolderModal';
import AddChatModal from '~components/modals/AddChatModal';
import RenameFolderModal from '~components/modals/RenameFolderModal';
import AddSubfolderModal from '~components/modals/AddSubfolderModal';
import RenameChatModal from '~components/modals/RenameChatModal';
import DeleteChatModal from '~components/modals/DeleteChatModal';
import MoveChatModal from '~components/modals/MoveChatModal';
import AddToFolderModal from '~components/modals/AddToFolderModal';

import PaywallModal from '~components/modals/PaywallModal';
import SignInPaywallModal from '~components/modals/SignInPaywallModal';
import PromptModal from '~components/modals/PromptModal';
import OnboardingModal from '~components/modals/OnboardingModal';

interface ModalManagerProps {
  enablePaywallListener?: boolean;
}

const ModalManager: React.FC<ModalManagerProps> = ({ enablePaywallListener = false }) => {
  const { type, isOpen, onClose, onOpen } = useModal();

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    if (isOpen) {
      document.addEventListener('keydown', handleKeyDown);
    }

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!enablePaywallListener) return;

    const handleAddToFolder = (event: CustomEvent) => {
      const { chatId, chatTitle, chatUrl } = event.detail || {}
      if (!chatId) return
      onOpen("addToFolder", { chatId, chatTitle, chatUrl })
    }

    globalThis.addEventListener(
      "gemfolders-add-to-folder",
      handleAddToFolder as EventListener
    )

    return () => {
      globalThis.removeEventListener(
        "gemfolders-add-to-folder",
        handleAddToFolder as EventListener
      )
    }
  }, [onOpen, enablePaywallListener])

  useEffect(() => {
    if (!enablePaywallListener) return;

    const handleOpenPaywall = (event: CustomEvent) => {
      const { reason } = event.detail || {};
      onOpen('paywall', { reason });
    };

    const handleOpenSignInPaywall = (event: CustomEvent) => {
      const { reason } = event.detail || {};
      onOpen('signInPaywall', { reason });
    };

    globalThis.addEventListener('gemfolders-open-paywall-modal', handleOpenPaywall as EventListener);
    globalThis.addEventListener('gemfolders-open-signin-paywall-modal', handleOpenSignInPaywall as EventListener);

    return () => {
      globalThis.removeEventListener('gemfolders-open-paywall-modal', handleOpenPaywall as EventListener);
      globalThis.removeEventListener('gemfolders-open-signin-paywall-modal', handleOpenSignInPaywall as EventListener);
    };
  }, [onOpen, enablePaywallListener]);

  if (!isOpen || !type) return null;

  const isTopPositioned = type === 'deleteFolder' || type === 'renameFolderModal' || type === 'renameChatModal' || type === 'deleteChatModal';
  const isTransparentOverlay = type === 'createFolder' || type === 'addSubfolder' || type === 'prompt';

  const handleOverlayClick = (e: React.MouseEvent) => {
    if (type === 'addSubfolder') {
      e.stopPropagation();
      return;
    }
    onClose();
  };

  return (
    <div
      data-modal-overlay="true"
      className={`organizer-fixed organizer-inset-0 organizer-overflow-x-hidden
        ${type === 'paywall' || type === 'signInPaywall' || type === 'onboarding' ? 'organizer-bg-black/50 organizer-backdrop-blur-sm' : 'organizer-bg-transparent'}
        ${isTransparentOverlay ? '' : 'organizer-flex organizer-justify-center'}
        ${isTopPositioned ? 'organizer-items-start organizer-pt-[20vh]' : ''}
        ${!isTopPositioned && !isTransparentOverlay ? 'organizer-items-center' : ''}
      `}
      style={{ zIndex: 2147483600 }}
      onClick={handleOverlayClick}
    >
      <div
        className={`organizer-pointer-events-auto organizer-max-w-full ${!isTransparentOverlay ? 'modal-animate-enter' : ''}`}
        onClick={(e) => e.stopPropagation()}
      >
        {type === 'createFolder' && <CreateFolderModal />}
        {type === 'colorPicker' && <ColorPickerModal />}
        {type === 'deleteFolder' && <DeleteFolderModal />}
        {type === 'addChat' && <AddChatModal />}
        {type === 'renameFolderModal' && <RenameFolderModal />}
        {type === 'addSubfolder' && <AddSubfolderModal />}
        {type === 'renameChatModal' && <RenameChatModal />}
        {type === 'deleteChatModal' && <DeleteChatModal />}
        {type === 'moveChatModal' && <MoveChatModal />}
        {type === 'addToFolder' && <AddToFolderModal />}
        {type === 'paywall' && <PaywallModal />}
        {type === 'signInPaywall' && <SignInPaywallModal />}
        {type === 'prompt' && <PromptModal />}
        {type === 'onboarding' && <OnboardingModal />}
      </div>
    </div>
  );
};

export default ModalManager;
