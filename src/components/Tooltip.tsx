import React, { type ReactNode } from "react"

import { cn } from "../lib/utils"

interface TooltipProps {
  children: ReactNode
  text: string
  position?: "top" | "bottom" | "left" | "right"
  /**
   * Cross-axis alignment of the bubble for top/bottom tooltips. The arrow
   * always points at the trigger's centre; "start"/"end" pin the bubble to
   * the trigger's edge so it can't be clipped by a nearby container edge
   * (e.g. the Gemini sidebar, which hides overflow).
   */
  align?: "center" | "start" | "end"
  className?: string
}

const containerClasses = {
  top: "organizer-bottom-full organizer-inset-x-0 organizer-mb-1 organizer-flex-col-reverse",
  bottom:
    "organizer-top-full organizer-inset-x-0 organizer-mt-1 organizer-flex-col",
  left: "organizer-right-full organizer-top-1/2 organizer--translate-y-1/2 organizer-mr-1 organizer-flex-row-reverse",
  right:
    "organizer-left-full organizer-top-1/2 organizer--translate-y-1/2 organizer-ml-1 organizer-flex-row"
}

const arrowClasses = {
  top: "organizer--mt-1",
  bottom: "organizer--mb-1",
  left: "organizer--ml-1",
  right: "organizer--mr-1"
}

const originClasses = {
  top: "organizer-origin-bottom",
  bottom: "organizer-origin-top",
  left: "organizer-origin-right",
  right: "organizer-origin-left"
}

// The container spans exactly the trigger's width, so the arrow (centred in
// it) points at the trigger while the bubble is free to overhang either way.
const bubbleAlignClasses = {
  center: "organizer-self-center",
  start: "organizer-self-start",
  end: "organizer-self-end"
}

const Tooltip = ({
  children,
  text,
  position = "bottom",
  align = "center",
  className
}: TooltipProps) => {
  const isVertical = position === "top" || position === "bottom"

  return (
    <div
      className={cn(
        "organizer-group/tooltip organizer-relative organizer-flex organizer-items-center organizer-justify-center",
        className
      )}>
      {children}

      <div
        className={cn(
          "organizer-pointer-events-none organizer-absolute organizer-flex organizer-items-center organizer-z-50 organizer-transition-all organizer-duration-200 organizer-ease-in-out group-hover/tooltip:organizer-delay-300 organizer-opacity-0 organizer-invisible group-hover/tooltip:organizer-opacity-100 group-hover/tooltip:organizer-visible organizer-scale-95 group-hover/tooltip:organizer-scale-100 organizer-drop-shadow-md",
          containerClasses[position],
          originClasses[position]
        )}>
        <div
          className={`organizer-z-20 organizer-h-2 organizer-w-2 organizer-shrink-0 organizer-rotate-45 organizer-bg-tooltip-bg ${arrowClasses[position]}`}
        />
        <span
          role="tooltip"
          className={cn(
            "organizer-z-10 organizer-relative organizer-shrink-0 organizer-rounded-md organizer-bg-tooltip-bg organizer-px-2 organizer-py-1.5 organizer-text-[13px] organizer-text-tooltip-text organizer-whitespace-nowrap",
            isVertical && bubbleAlignClasses[align]
          )}>
          {text}
        </span>
      </div>
    </div>
  )
}

export default Tooltip
