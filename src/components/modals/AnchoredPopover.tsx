import React, { useEffect, useLayoutEffect, useRef, useState } from "react"

import { getPopoverPosition } from "~lib/popoverPosition"
import { cn } from "~lib/utils"

import { useModal } from "../../context/ModalContext"
import { POPOVER_SURFACE } from "./ModalShell"

interface AnchoredPopoverProps {
  width: number
  children: React.ReactNode
}

/** Small popover with an arrow, attached to the button that opened the modal. */
const AnchoredPopover: React.FC<AnchoredPopoverProps> = ({ width, children }) => {
  const { data } = useModal()
  const anchor = data?.anchorRect
  const rightStart = data?.placement === "right-start"
  const ref = useRef<HTMLDivElement>(null)
  const [height, setHeight] = useState(0)
  const [viewport, setViewport] = useState({
    width: globalThis.innerWidth,
    height: globalThis.innerHeight
  })

  // Runs after every render: the content can grow (errors, delete confirm).
  useLayoutEffect(() => {
    if (ref.current) setHeight(ref.current.offsetHeight)
  })

  useEffect(() => {
    const onResize = () =>
      setViewport({ width: globalThis.innerWidth, height: globalThis.innerHeight })
    globalThis.addEventListener("resize", onResize)
    return () => globalThis.removeEventListener("resize", onResize)
  }, [])

  const position = anchor
    ? getPopoverPosition(
        anchor,
        { width, height },
        viewport,
        rightStart ? "right-start" : "bottom-end"
      )
    : null

  return (
    <div
      ref={ref}
      style={
        position
          ? { position: "absolute", top: position.top, left: position.left, width }
          : { width }
      }
      onClick={(e) => e.stopPropagation()}
      className={cn("organizer-relative organizer-p-3 modal-animate-fade", POPOVER_SURFACE)}>
      {position && position.arrow !== null && (
        <div
          className={cn(
            "organizer-absolute organizer-h-2.5 organizer-w-2.5 organizer-rotate-45 organizer-border-border-subtle organizer-bg-bg-popover",
            rightStart
              ? "organizer-border-b organizer-border-l"
              : "organizer-border-l organizer-border-t"
          )}
          style={
            rightStart
              ? { top: position.arrow, left: -6 }
              : { top: -6, left: position.arrow }
          }
        />
      )}
      {children}
    </div>
  )
}

export default AnchoredPopover
