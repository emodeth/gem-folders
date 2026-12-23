import { getPopoverPosition } from "./popoverPosition"

const rect = (left: number, top: number, width: number, height: number) => ({
  left, top, width, height, right: left + width, bottom: top + height
})
const viewport = { width: 1200, height: 800 }

describe("getPopoverPosition", () => {
  it("aligns with the anchor's right edge and points at its centre", () => {
    const p = getPopoverPosition(rect(1152, 80, 32, 32), { width: 215, height: 120 }, viewport)
    expect(p).toEqual({ left: 1184 - 215, top: 124, arrow: 1168 - 969 - 5 })
  })

  it("stays on screen for a button near the left edge", () => {
    const p = getPopoverPosition(rect(80, 300, 120, 30), { width: 215, height: 120 }, viewport)
    expect(p.left).toBe(8)
    expect(p.arrow).toBe(140 - 8 - 5)
  })

  it("moves up and hides the arrow when there is no room below", () => {
    const p = getPopoverPosition(rect(1100, 740, 24, 24), { width: 280, height: 300 }, viewport)
    expect(p.top).toBe(800 - 300 - 8)
    expect(p.arrow).toBeNull()
  })

  it("opens to the right of the anchor", () => {
    const p = getPopoverPosition(rect(250, 200, 28, 28), { width: 215, height: 120 }, viewport, "right-start")
    expect(p).toEqual({ left: 290, top: 192, arrow: 17 })
  })
})
