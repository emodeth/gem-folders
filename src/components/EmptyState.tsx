import React from "react"

import { cn } from "~lib/utils"

interface EmptyStateProps {
  icon: React.ReactNode
  title: string
  description: string
  action?: React.ReactNode
  className?: string
}

/** Small centred placeholder shared by the sidebar lists. */
const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  action,
  className
}) => (
  <div
    className={cn(
      "organizer-flex organizer-flex-col organizer-items-center organizer-justify-center organizer-py-8 organizer-w-full organizer-text-text-secondary modal-animate-fade",
      className
    )}>
    <div className="organizer-p-2">{icon}</div>
    <h3 className="organizer-text-sm organizer-font-medium organizer-mb-1 organizer-text-center organizer-text-text-primary">
      {title}
    </h3>
    <p className="organizer-text-xs organizer-text-center organizer-text-text-muted organizer-max-w-[200px]">
      {description}
    </p>
    {action && <div className="organizer-mt-3">{action}</div>}
  </div>
)

export default EmptyState
