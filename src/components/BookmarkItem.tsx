import React from "react";
import { Bookmark, MessageSquareText } from "lucide-react";
import type { BookmarkedChat } from "../lib/storage";
import Tooltip from "./Tooltip";
import { useI18n } from "~lib/i18n";

interface BookmarkItemProps {
  bookmark: BookmarkedChat;
  onRemove: (e: React.MouseEvent, chatId: string) => void;
}

const BookmarkItem: React.FC<BookmarkItemProps> = ({ bookmark, onRemove }) => {
  const { t } = useI18n();
  return (
    <a
      href={bookmark.url}
      className="organizer-flex organizer-items-center organizer-gap-2 organizer-h-7 organizer-shrink-0 organizer-pl-2 organizer-pr-1 organizer-rounded-md organizer-bg-bg-input hover:organizer-bg-bg-input-focus organizer-transition-all organizer-duration-200 organizer-group"
    >
      <MessageSquareText
        size={14}
        className="organizer-flex-shrink-0 organizer-text-text-primary"
      />
      <span className="organizer-text-text-primary organizer-text-sm organizer-truncate organizer-flex-1 organizer-font-semibold">
        {bookmark.title}
      </span>
      <Tooltip text={t("removeBookmark")} position="left">
        <button
          onClick={(e) => onRemove(e, bookmark.id)}
          className="organizer-flex-shrink-0 organizer-p-1 organizer-rounded-full hover:organizer-bg-bg-hover organizer-text-text-primary organizer-transition-colors"
        >
          <Bookmark size={14} fill="currentColor" />
        </button>
      </Tooltip>
    </a>
  );
};

export default BookmarkItem;
