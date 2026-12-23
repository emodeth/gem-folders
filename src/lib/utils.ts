import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function truncateText(text: string, maxLength: number = 20): string {
  if (!text) return ""
  if (text.length <= maxLength) return text
  return text.slice(0, maxLength) + "..."
}

export interface AnchorRect {
  top: number
  left: number
  bottom: number
  right: number
  width: number
  height: number
}

/** Plain copy of an element's position, for popovers anchored to it. */
export const toAnchorRect = (element: Element): AnchorRect => {
  const { top, left, bottom, right, width, height } = element.getBoundingClientRect()
  return { top, left, bottom, right, width, height }
}
