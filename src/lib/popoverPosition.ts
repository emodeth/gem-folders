import type { AnchorRect } from "./utils"

export type PopoverPlacement = "bottom-end" | "right-start"

const GAP = 12
const EDGE = 8
const ARROW = 10

export interface PopoverPosition {
  top: number
  left: number
  /** Arrow offset along the popover edge; null when it can't reach the anchor. */
  arrow: number | null
}

const clamp = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(value, max))

/**
 * Places a popover next to its anchor and keeps it inside the viewport, e.g.
 * when the anchor sits near the left edge in Gemini's own sidebar.
 */
export const getPopoverPosition = (
  anchor: AnchorRect,
  size: { width: number; height: number },
  viewport: { width: number; height: number },
  placement: PopoverPlacement = "bottom-end"
): PopoverPosition => {
  const maxLeft = viewport.width - size.width - EDGE
  const maxTop = viewport.height - size.height - EDGE

  if (placement === "right-start") {
    const left = clamp(anchor.right + GAP, EDGE, maxLeft)
    const top = clamp(anchor.top - EDGE, EDGE, maxTop)
    const arrow = anchor.top + anchor.height / 2 - top - ARROW / 2
    const reaches = left === anchor.right + GAP && arrow >= EDGE && arrow <= size.height - EDGE - ARROW
    return { top, left, arrow: reaches ? arrow : null }
  }

  const left = clamp(anchor.right - size.width, EDGE, maxLeft)
  const top = clamp(anchor.bottom + GAP, EDGE, maxTop)
  const arrow = clamp(
    anchor.left + anchor.width / 2 - left - ARROW / 2,
    EDGE,
    size.width - EDGE - ARROW
  )
  return { top, left, arrow: top === anchor.bottom + GAP ? arrow : null }
}
