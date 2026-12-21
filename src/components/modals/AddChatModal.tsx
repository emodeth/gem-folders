import React, { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { Loader2 } from "lucide-react";
import { useModal } from "~context/ModalContext";
import ChatItem from "../ChatItem";
import { fetchGeminiChats, loadMoreGeminiChats, type GeminiChat } from "~lib/geminiChats";
import type { ChatToAdd } from "~lib/storage";
import { Button } from "~components/ui/Button";
import { Input } from "~components/ui/Input";
import { useI18n } from "~lib/i18n";
import { ModalCard, ModalFooter, ModalHeader } from "./ModalShell";

interface LoadState {
  isLoadingMore: boolean;
  progress: number;
}

const CHATS_PER_PAGE = 10;

const AddChatModal: React.FC = () => {
  const { t } = useI18n();
  const { onClose, data } = useModal();
  const {
    folderName = "folder",
    folderId,
    existingChatIds = [],
    initialChats = [],
    onAddChatsToFolder
  } = data || {};

  const [selectedChats, setSelectedChats] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [visibleChatCount, setVisibleChatCount] = useState(CHATS_PER_PAGE);
  const [chats, setChats] = useState<GeminiChat[]>(initialChats);
  const [isInitialLoading, setIsInitialLoading] = useState(initialChats.length === 0);
  const [loadState, setLoadState] = useState<LoadState>({
    isLoadingMore: false,
    progress: 0,
  });

  useEffect(() => {
    if (initialChats.length > 0) {
      setChats(initialChats);
      setIsInitialLoading(false);
      return;
    }

    let cancelled = false;

    const loadChats = async () => {
      try {
        const loadedChats = await fetchGeminiChats();
        if (!cancelled) {
          setChats(loadedChats);
        }
      } catch (error) {
        console.error("Failed to load chats:", error);
        if (!cancelled) {
          toast.error("Failed to load chats");
        }
      } finally {
        if (!cancelled) {
          setIsInitialLoading(false);
        }
      }
    };

    loadChats();

    return () => {
      cancelled = true;
    };
  }, [initialChats]);

  const handleLoadMore = async () => {
    setLoadState({ isLoadingMore: true, progress: chats.length });
    try {
      const allChats = await loadMoreGeminiChats((loaded) => {
        setLoadState((prev) => ({ ...prev, progress: loaded }));
      });
      setChats(allChats);
      toast.success(`Loaded ${allChats.length} chats`);
    } catch (error) {
      console.error("Failed to load more chats:", error);
      toast.error("Failed to load chats");
    } finally {
      setLoadState((prev) => ({ ...prev, isLoadingMore: false }));
    }
  };

  const toggleChat = (id: string) => {
    setSelectedChats((prev) =>
      prev.includes(id) ? prev.filter((chatId) => chatId !== id) : [...prev, id]
    );
  };

  const handleSave = async () => {
    if (!folderId || !onAddChatsToFolder || selectedChats.length === 0) {
      onClose();
      return;
    }

    const chatsToAdd: ChatToAdd[] = selectedChats
      .map((chatId) => {
        const chat = chats.find((c) => c.id === chatId);
        if (!chat) return null;
        return { id: chat.id, title: chat.title, url: chat.url };
      })
      .filter((chat): chat is ChatToAdd => chat !== null);

    await onAddChatsToFolder(folderId, chatsToAdd);
    toast.success(`${chatsToAdd.length} chat${chatsToAdd.length === 1 ? '' : 's'} added to folder`);
    onClose();
  };

  const formatDate = (isoString?: string): string => {
    if (!isoString) return '';
    try {
      return new Date(isoString).toLocaleString();
    } catch {
      return isoString;
    }
  };

  const filteredChats = chats
    .filter((chat) => !existingChatIds.includes(chat.id))
    .filter((chat) => chat.title.toLowerCase().includes(searchQuery.toLowerCase()))
    .sort((a, b) => {
      const indexA = a.sortIndex ?? Number.MAX_SAFE_INTEGER;
      const indexB = b.sortIndex ?? Number.MAX_SAFE_INTEGER;
      return indexA - indexB;
    });
  const visibleChats = filteredChats.slice(0, visibleChatCount);
  const hasMoreChats = visibleChatCount < filteredChats.length;

  const getEmptyStateMessage = () => {
    if (isInitialLoading) {
      return "Loading chats from sidebar...";
    }
    if (chats.length === 0) {
      return "No chats found. Open the sidebar to load your chat history.";
    }
    return "No chats match your search.";
  };

  const renderChatList = () => {
    if (isInitialLoading) {
      return (
        <div className="organizer-text-center organizer-py-8 organizer-flex organizer-flex-col organizer-items-center organizer-gap-2">
          <Loader2 size={20} className="organizer-animate-spin organizer-text-primary" />
          <p className="organizer-text-text-muted organizer-text-sm">
            Loading chats from sidebar...
          </p>
        </div>
      );
    }

    if (filteredChats.length === 0) {
      return (
        <div className="organizer-text-center organizer-py-8">
          <p className="organizer-text-text-muted organizer-text-sm">
            {getEmptyStateMessage()}
          </p>
        </div>
      );
    }

    return (
      <div className="organizer-flex organizer-flex-col organizer-gap-0.5">
        {visibleChats.map((chat) => (
          <ChatItem
            key={chat.id}
            chat={{
              id: chat.id,
              title: chat.title.length > 120 ? chat.title.slice(0, 120) + "..." : chat.title,

              date: formatDate(chat.lastUpdated),
            }}
            isSelected={selectedChats.includes(chat.id)}
            onToggle={toggleChat}
          />
        ))}
      </div>
    );
  };

  return (
    <ModalCard
      className="organizer-w-[480px] organizer-flex organizer-flex-col"
      style={{ maxHeight: "80vh" }}
    >
      <ModalHeader
        title={
          <>
            Add chats to{" "}
            <span className="organizer-text-primary">{folderName}</span>
            {" "}folder
          </>
        }
        onClose={onClose}
      />

      <div className="organizer-pb-2 organizer-px-2 organizer-flex-1 organizer-overflow-hidden organizer-flex organizer-flex-col">
        <div className="organizer-relative organizer-mb-2 organizer-px-2">
          <Input
            type="text"
            placeholder={t("filterChats")}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            variant="ghost"
            size="sm"
          />
        </div>

        <div className="organizer-text-center organizer-mb-2">
          <p className="organizer-text-text-secondary organizer-text-xs">
            {loadState.isLoadingMore
              ? `Loading chats... (${loadState.progress} found)`
              : isInitialLoading
                ? "Loading visible chats from sidebar..."
                : "Chat history is scraped from the sidebar. Some chats may not be shown."}
          </p>
          <button
            className="organizer-text-primary organizer-text-xs organizer-h-7 organizer-px-2 hover:organizer-bg-bg-hover organizer-rounded-lg organizer-text-decoration-none organizer-mt-1 organizer-inline-flex organizer-items-center organizer-gap-1.5 disabled:organizer-opacity-50 disabled:organizer-cursor-not-allowed"
            onClick={handleLoadMore}
            disabled={loadState.isLoadingMore || isInitialLoading}
          >
            {loadState.isLoadingMore && <Loader2 size={12} className="organizer-animate-spin" />}
            {loadState.isLoadingMore ? "Loading..." : "Import all chats"}
          </button>
        </div>

        <div className="organizer-overflow-x-hidden organizer-overflow-y-auto organizer-flex-1 organizer-min-w-0 organizer-pr-2 organizer-scrollbar-thin">
          {renderChatList()}
          {hasMoreChats && (
            <div className="organizer-flex organizer-justify-center organizer-py-2">
              <button
                className="organizer-h-7 organizer-rounded-lg organizer-px-3 organizer-text-xs organizer-font-medium organizer-text-primary hover:organizer-bg-bg-hover organizer-transition-[background-color,transform] active:organizer-scale-[0.96]"
                onClick={() => setVisibleChatCount((count) => count + CHATS_PER_PAGE)}
              >
                {t("showMore", { count: Math.min(CHATS_PER_PAGE, filteredChats.length - visibleChatCount) })}
              </button>
            </div>
          )}
        </div>
      </div>

      <ModalFooter className="organizer-justify-between organizer-border-t organizer-border-border-subtle organizer-pt-3">
        <div className="organizer-text-xs organizer-text-text-muted">
          {selectedChats.length > 0 && (
            <span>{selectedChats.length} chat{selectedChats.length === 1 ? '' : 's'} selected</span>
          )}
        </div>
        <div className="organizer-flex organizer-gap-2">
          <Button
            variant="cancel"
            onClick={() => setSelectedChats([])}
            disabled={selectedChats.length === 0}
          >
            {t("clear")}
          </Button>
          <Button
            variant="default"
            onClick={handleSave}
            disabled={selectedChats.length === 0}
          >
            {t("save")}
          </Button>
        </div>
      </ModalFooter>
    </ModalCard>
  );
};

export default AddChatModal;
