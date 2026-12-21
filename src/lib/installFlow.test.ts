import {
  buildUninstallUrl,
  handleInstalled,
  refreshUninstallUrl,
  UNINSTALL_BASE_URL
} from "./installFlow"
import { resolvePageLanguage } from "./settings"

const DAY = 86_400_000

describe("buildUninstallUrl", () => {
  it("includes only version, days since install and browser", () => {
    const url = new URL(
      buildUninstallUrl({ version: "2.1.0", daysSinceInstall: 12, browser: "edge" })
    )
    expect(`${url.origin}${url.pathname}`).toBe(UNINSTALL_BASE_URL)
    expect(Object.fromEntries(url.searchParams)).toEqual({
      v: "2.1.0",
      d: "12",
      b: "edge"
    })
  })

  it("clamps and floors bad day values", () => {
    const params = (d: number) =>
      new URL(
        buildUninstallUrl({ version: "1.0.0", daysSinceInstall: d, browser: "chrome" })
      ).searchParams.get("d")
    expect(params(-3)).toBe("0")
    expect(params(4.9)).toBe("4")
    expect(params(Number.NaN)).toBe("0")
  })
})

describe("install flow", () => {
  let store: Record<string, unknown>
  let tabsCreate: jest.Mock
  let setUninstallURL: jest.Mock

  beforeEach(() => {
    store = {}
    tabsCreate = jest.fn(() => Promise.resolve({}))
    setUninstallURL = jest.fn(() => Promise.resolve())
    ;(globalThis as any).fetch = jest.fn(() => Promise.resolve({ ok: true }))
    ;(globalThis as any).chrome = {
      runtime: {
        getManifest: () => ({ version: "2.1.0" }),
        getURL: (path: string) => `chrome-extension://abc/${path}`,
        setUninstallURL
      },
      tabs: { create: tabsCreate },
      storage: {
        local: {
          get: jest.fn((keys: string[]) =>
            Promise.resolve(
              Object.fromEntries(keys.filter((k) => k in store).map((k) => [k, store[k]]))
            )
          ),
          set: jest.fn((items: Record<string, unknown>) => {
            Object.assign(store, items)
            return Promise.resolve()
          })
        }
      }
    }
  })

  it("opens the welcome tab once on install and sets the uninstall URL", async () => {
    await handleInstalled({ reason: "install" } as chrome.runtime.InstalledDetails)

    expect(tabsCreate).toHaveBeenCalledTimes(1)
    expect(tabsCreate).toHaveBeenCalledWith({
      url: "chrome-extension://abc/tabs/welcome.html"
    })
    expect(store.gf_install_id).toEqual(expect.any(String))
    expect(setUninstallURL).toHaveBeenCalledTimes(1)
    const url = new URL(setUninstallURL.mock.calls[0][0])
    expect(Object.fromEntries(url.searchParams)).toEqual({
      v: "2.1.0",
      d: "0",
      b: "chrome"
    })
  })

  it("opens no tab on update but refreshes the uninstall URL", async () => {
    store.gf_install_id = "existing"
    store.gf_installed_at = Date.now() - 10 * DAY - 1000

    await handleInstalled({
      reason: "update",
      previousVersion: "2.0.7"
    } as chrome.runtime.InstalledDetails)

    expect(tabsCreate).not.toHaveBeenCalled()
    expect(setUninstallURL).toHaveBeenCalledTimes(1)
    expect(new URL(setUninstallURL.mock.calls[0][0]).searchParams.get("d")).toBe("10")
  })

  it("opens the what's new tab on update only when the flag is on", async () => {
    await handleInstalled(
      { reason: "update", previousVersion: "2.0.7" } as chrome.runtime.InstalledDetails,
      { whatsNewTabEnabled: true }
    )
    expect(tabsCreate).toHaveBeenCalledWith({
      url: "chrome-extension://abc/tabs/whats-new.html"
    })
  })

  it("does nothing visible for other reasons", async () => {
    await handleInstalled({
      reason: "chrome_update"
    } as chrome.runtime.InstalledDetails)
    expect(tabsCreate).not.toHaveBeenCalled()
    expect(setUninstallURL).not.toHaveBeenCalled()
  })

  it("refreshUninstallUrl never throws", async () => {
    setUninstallURL.mockImplementation(() => Promise.reject(new Error("nope")))
    await expect(refreshUninstallUrl()).resolves.toBeUndefined()
  })

  it("puts no ids or email in the uninstall URL", async () => {
    store.gf_install_id = "secret-install-id"
    await handleInstalled({ reason: "install" } as chrome.runtime.InstalledDetails)
    const url: string = setUninstallURL.mock.calls[0][0]
    expect(url).not.toContain("secret-install-id")
    expect(url).not.toContain("@")
  })
})

describe("resolvePageLanguage", () => {
  it("follows the browser language when no preference is stored", () => {
    expect(resolvePageLanguage(undefined, "de-DE")).toBe("de")
    expect(resolvePageLanguage({ language: "tr" }, "es-419")).toBe("es")
    expect(resolvePageLanguage(undefined, "fr-FR")).toBe("en")
    expect(resolvePageLanguage(undefined, undefined)).toBe("en")
  })

  it("uses the stored language when the user picked one", () => {
    expect(
      resolvePageLanguage({ language: "tr", languagePreferenceSet: true }, "de-DE")
    ).toBe("tr")
  })
})
