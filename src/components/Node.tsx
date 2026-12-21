import { useEffect } from "react";
import { ChevronDown, ChevronRight, Folder, GripVertical, MessageSquareText } from "lucide-react";
import { isLightColor } from "../constants/colors";
import { useFolder } from "../context/FolderContext";
import { useChat } from "../context/ChatContext";
import { useBulkSelection } from "./BulkActionBar";
import { isMultiSelectClick } from "../lib/bulkActions";
import { BULK_ACTIONS_ENABLED } from "../lib/featureFlags";

const Node = ({ node, style, dragHandle, dragWidth = 260 }: any) => {
  const { openContextMenu } = useFolder();
  const { openChatContextMenu } = useChat();
  const bulk = useBulkSelection();
  const isBulkSelected = BULK_ACTIONS_ENABLED && bulk.active && node.isSelected;

  useEffect(() => {
    if (node.willReceiveDrop && !node.isOpen && node.data.type !== 'chat') {
      const timer = setTimeout(() => {
        node.toggle();
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [node.willReceiveDrop, node.isOpen, node.data.type, node]);

  const handleContextMenu = (e: React.MouseEvent) => {
    if (node.data.type === 'chat') {
      openChatContextMenu(e, {
        id: node.data.id,
        name: node.data.name,
        url: node.data.chatUrl,
        folderId: node.parent?.id,
        originalId: node.data.originalId
      });
      return;
    }

    openContextMenu(e, {
      id: node.data.id,
      name: node.data.name,
      color: node.data.color,
      childrenCount: node.data.children?.length || 0,
    });
  };

  function renderFolder() {
    const bgColor = node.data.color || "#4e8ff8";
    const textColor = isLightColor(bgColor) ? "#1f1f1f" : "#fff";
    const hasChildren = node.data.children?.length > 0;

    const renderIcon = () => {
      if (!hasChildren) {
        return <Folder className="organizer-mr-1.5 organizer-shrink-0" size={14} style={{ color: bgColor }} fill={bgColor} />;
      }
      return node.isOpen
        ? <ChevronDown className="organizer-mr-1.5 organizer-shrink-0" size={14} />
        : <ChevronRight className="organizer-mr-1.5 organizer-shrink-0" size={14} />;
    };

    return (
      <>
        {renderIcon()}
        <div
          className="organizer-flex-1 organizer-flex organizer-items-center organizer-justify-between organizer-h-full organizer-px-2 organizer-rounded-md organizer-overflow-hidden organizer-text-text-folder hover:organizer-text-text-folder-hover organizer-transition-colors"
          style={{ backgroundColor: bgColor, color: textColor }}
        >
          <span className="organizer-truncate organizer-min-w-0">{node.data.name}</span>
          {hasChildren ? (
            <span className="organizer-text-xs organizer-shrink-0 organizer-ml-2">{node.data.children.length} {node.data.children.length === 1 ? "item" : "items"}</span>
          ) : null}
        </div>
      </>
    )
  }

  function renderChat() {
    return (
      <>
        <MessageSquareText className="organizer-ml-1 organizer-shrink-0" size={14} />
        <div className="organizer-flex-1 organizer-flex organizer-items-center organizer-px-2 organizer-h-full organizer-overflow-hidden">
          <span className="organizer-truncate">{node.data.name}</span>
        </div>
      </>
    )
  }

  return (
    <div
      onClick={(e) => {
        if (BULK_ACTIONS_ENABLED && isMultiSelectClick(e)) {
          // Shift: range; Ctrl/Cmd: toggle. Handled here (react-arborist's
          // row handler only knows metaKey) and kept from navigating.
          e.preventDefault();
          e.stopPropagation();
          // Shift keeps the last clicked row as the range anchor.
          bulk.enter(!e.shiftKey);
          if (e.shiftKey) {
            node.selectContiguous();
          } else if (node.isSelected && bulk.active) {
            node.deselect();
          } else {
            node.selectMulti();
          }
          return;
        }
        if (bulk.active) bulk.exit();
        if (node.data.type === "chat" && node.data.chatUrl) {
          globalThis.location.href = node.data.chatUrl;
        } else if (node.isInternal) {
          node.toggle();
        }
      }}
      onContextMenu={handleContextMenu}
      style={{
        ...style,
        ...(node.isDragging && {
          width: `${dragWidth}px`,
          maxWidth: `${dragWidth}px`,
          background: "var(--bg-background)",
          borderRadius: "6px",
          opacity: 0.5
        })
      }}
      aria-selected={isBulkSelected || undefined}
      className={`organizer-text-sm organizer-font-semibold organizer-flex organizer-items-center organizer-h-7 organizer-mb-1 organizer-text-text-primary organizer-cursor-pointer organizer-rounded-md ${isBulkSelected ? "organizer-bg-bg-surface-hover organizer-ring-2 organizer-ring-primary" : ""}`}
      ref={dragHandle}
    >
      <GripVertical className="organizer-mr-1 organizer-shrink-0 organizer-text-text-muted" size={12} />
      {node.data.type === 'chat' ? renderChat() : renderFolder()}
    </div>
  );
}

export default Node
