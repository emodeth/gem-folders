import {
  detectBrowser,
  supportsChromeAuthToken,
  supportsExternallyConnectable
} from "./browser"

const CHROME_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
const EDGE_UA = `${CHROME_UA} Edg/131.0.0.0`
const FIREFOX_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0"

describe("detectBrowser", () => {
  it.each([
    ["chrome", "chrome"],
    ["edge", "edge"],
    ["firefox", "firefox"],
    ["gecko", "firefox"],
    ["FIREFOX", "firefox"]
  ])("uses the build target %s", (target, expected) => {
    // The target wins over the user agent.
    expect(detectBrowser(target, CHROME_UA)).toBe(expected)
  })

  it.each([
    [CHROME_UA, "chrome"],
    [EDGE_UA, "edge"],
    [FIREFOX_UA, "firefox"],
    ["", "chrome"]
  ])("falls back to the user agent without a known target", (ua, expected) => {
    expect(detectBrowser(undefined, ua)).toBe(expected)
    expect(detectBrowser("safari", ua)).toBe(expected)
  })
})

describe("capabilities", () => {
  it("only uses getAuthToken on Chrome", () => {
    expect(supportsChromeAuthToken("chrome")).toBe(true)
    expect(supportsChromeAuthToken("edge")).toBe(false)
    expect(supportsChromeAuthToken("firefox")).toBe(false)
  })

  it("has no externally_connectable on Firefox", () => {
    expect(supportsExternallyConnectable("chrome")).toBe(true)
    expect(supportsExternallyConnectable("edge")).toBe(true)
    expect(supportsExternallyConnectable("firefox")).toBe(false)
  })
})
