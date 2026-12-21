import { X } from "lucide-react"
import React from "react"

import { cn } from "~lib/utils"

import { Button } from "../ui/Button"

/**
 * Shared surface for every floating panel (dialogs, popovers, menus) so they
 * all use the same background, border, radius and shadow.
 */
export const POPOVER_SURFACE =
  "organizer-bg-bg-popover organizer-rounded-xl organizer-border organizer-border-border-subtle organizer-shadow-popover"

interface ModalCardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode
}

export const ModalCard = React.forwardRef<HTMLDivElement, ModalCardProps>(
  ({ className, children, onClick, ...props }, ref) => (
    <div
      ref={ref}
      className={cn(
        POPOVER_SURFACE,
        "organizer-max-w-[calc(100vw-32px)] organizer-overflow-hidden",
        className
      )}
      onClick={(e) => {
        e.stopPropagation()
        onClick?.(e)
      }}
      {...props}>
      {children}
    </div>
  )
)
ModalCard.displayName = "ModalCard"

interface ModalHeaderProps {
  title: React.ReactNode
  icon?: React.ReactNode
  onClose: () => void
}

export const ModalHeader: React.FC<ModalHeaderProps> = ({
  title,
  icon,
  onClose
}) => (
  <div className="organizer-flex organizer-h-11 organizer-shrink-0 organizer-items-center organizer-justify-between organizer-gap-2 organizer-pl-4 organizer-pr-2">
    <div className="organizer-flex organizer-min-w-0 organizer-items-center organizer-gap-2 organizer-text-sm organizer-font-medium organizer-text-text-primary">
      {icon ? (
        <span className="organizer-flex organizer-shrink-0 organizer-text-text-secondary">
          {icon}
        </span>
      ) : null}
      <span className="organizer-min-w-0 organizer-truncate">{title}</span>
    </div>
    <Button
      type="button"
      variant="ghostIcon"
      aria-label="Close"
      onClick={onClose}>
      <X size={16} />
    </Button>
  </div>
)

export const ModalFooter: React.FC<{
  children: React.ReactNode
  className?: string
}> = ({ children, className }) => (
  <div
    className={cn(
      "organizer-flex organizer-shrink-0 organizer-items-center organizer-justify-end organizer-gap-2 organizer-px-4 organizer-pb-3 organizer-pt-2",
      className
    )}>
    {children}
  </div>
)
