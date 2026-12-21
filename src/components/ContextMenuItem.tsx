import React, { useState, useRef } from "react";

/** Shared surface styles for the folder and chat context menus. */
export const contextMenuStyles = {
  menu: {
    position: "fixed" as const,
    zIndex: 100000,
    minWidth: 168,
    backgroundColor: "var(--bg-popover)",
    border: "1px solid var(--border-subtle)",
    borderRadius: 10,
    boxShadow: "var(--shadow-popover)",
    padding: 4,
    display: "flex",
    flexDirection: "column" as const,
    gap: 0,
    fontFamily: "var(--font-sans)",
  },
  header: {
    padding: "4px 8px",
    fontSize: 11,
    lineHeight: "16px",
    fontWeight: 500,
    letterSpacing: "0.02em",
    color: "var(--text-secondary)",
    whiteSpace: "nowrap" as const,
    overflow: "hidden" as const,
    textOverflow: "ellipsis" as const,
    maxWidth: 180,
  },
  separator: {
    height: 1,
    margin: "4px 0",
    backgroundColor: "var(--border-subtle)",
  },
};

export const ContextMenuSeparator: React.FC = () => (
  <div role="separator" style={contextMenuStyles.separator} />
);

interface ContextMenuItemProps {
  icon: React.ReactNode;
  label: string;
  onClick?: () => void;
  onClickWithRect?: (rect: DOMRect) => void;
  isDanger?: boolean;
}

const ContextMenuItem: React.FC<ContextMenuItemProps> = ({
  icon,
  label,
  onClick,
  onClickWithRect,
  isDanger = false,
}) => {
  const [isHovered, setIsHovered] = useState(false);
  const itemRef = useRef<HTMLButtonElement>(null);

  const handleClick = () => {
    if (onClickWithRect && itemRef.current) {
      const rect = itemRef.current.getBoundingClientRect();
      onClickWithRect(rect);
    } else if (onClick) {
      onClick();
    }
  };

  const hoverBackground = isDanger ? "var(--bg-danger-hover)" : "var(--bg-hover)";

  return (
    <button
      ref={itemRef}
      type="button"
      role="menuitem"
      style={{
        display: "flex",
        alignItems: "center",
        gap: 8,
        width: "100%",
        height: 28,
        padding: "0 8px",
        fontSize: 13,
        fontWeight: 400,
        fontFamily: "inherit",
        lineHeight: "18px",
        color: isDanger ? "var(--color-danger)" : "var(--text-primary)",
        cursor: "pointer",
        borderRadius: 6,
        border: "none",
        transition: "background-color 0.12s ease",
        userSelect: "none",
        backgroundColor: isHovered ? hoverBackground : "transparent",
        textAlign: "left",
      }}
      onClick={handleClick}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <span
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          width: 16,
          height: 16,
          flexShrink: 0,
          opacity: isDanger ? 1 : 0.8,
        }}
      >
        {icon}
      </span>
      <span style={{ flex: 1, whiteSpace: "nowrap" }}>{label}</span>
    </button>
  );
};

export default ContextMenuItem;
