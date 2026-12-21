import { sanitizeProps, toPaywallReason } from "./analyticsSchema"

describe("sanitizeProps", () => {
  it("strips strings that are not in an allowed enum", () => {
    const out = sanitizeProps({
      reason: "My secret chat title",
      plan: "lifetime",
      method: "password",
      limit_type: "folder"
    })
    expect(out).toEqual({ plan: "lifetime", limit_type: "folder" })
  })

  it("drops unknown keys and wrong types", () => {
    const out = sanitizeProps({
      email: "someone@example.com",
      folder_name: "Taxes",
      total_folders: "12",
      depth: 2,
      result_count: Number.NaN
    } as never)
    expect(out).toEqual({ depth: 2 })
  })

  it("handles non-objects", () => {
    expect(sanitizeProps(null)).toEqual({})
    expect(sanitizeProps("x")).toEqual({})
  })
})

describe("toPaywallReason", () => {
  it("maps UI reasons and falls back to other", () => {
    expect(toPaywallReason("folder limit")).toBe("folder_limit")
    expect(toPaywallReason("subfolder-limit")).toBe("subfolder_limit")
    expect(toPaywallReason("something a user typed")).toBe("other")
    expect(toPaywallReason(undefined)).toBe("other")
  })
})

describe("background analytics", () => {
  const store: Record<string, unknown> = {}
  const fetchMock = jest.fn(() => Promise.resolve({ ok: true }))

  beforeEach(() => {
    for (const k of Object.keys(store)) delete store[k]
    fetchMock.mockClear()
    ;(globalThis as any).fetch = fetchMock
    ;(globalThis as any).chrome = {
      runtime: { getManifest: () => ({ version: "2.1.0" }) },
      storage: {
        local: {
          get: async (keys: string[]) =>
            Object.fromEntries(keys.filter((k) => k in store).map((k) => [k, store[k]])),
          set: async (v: Record<string, unknown>) => Object.assign(store, v),
          remove: async () => undefined
        }
      }
    }
    if (!(globalThis.crypto as any)?.randomUUID) {
      ;(globalThis as any).crypto = { randomUUID: () => "00000000-0000-4000-8000-000000000000" }
    }
  })

  const load = (key: string) => {
    process.env.PLASMO_PUBLIC_POSTHOG_KEY = key
    let mod: typeof import("./analyticsBackground")
    jest.isolateModules(() => {
      mod = require("./analyticsBackground")
    })
    return mod!
  }

  it("sends nothing when the key is missing", async () => {
    const a = load("")
    for (let i = 0; i < 12; i++) await a.trackBackground("folder_created", { depth: 0 })
    await a.flush()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("sends nothing when the user turned sharing off", async () => {
    const a = load("phc_test")
    store["gemfolders-organizer-settings"] = { shareUsageData: false }
    for (let i = 0; i < 12; i++) await a.trackBackground("folder_created", { depth: 0 })
    await a.flush()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("batches 10 events and strips unsafe props", async () => {
    const a = load("phc_test")
    for (let i = 0; i < 10; i++) {
      await a.trackBackground("paywall_viewed", { reason: "folder_limit", title: "x" } as never)
    }
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const body = JSON.parse((fetchMock.mock.calls[0] as any)[1].body)
    expect(body.batch).toHaveLength(10)
    expect(body.batch[0].properties.reason).toBe("folder_limit")
    expect(body.batch[0].properties.title).toBeUndefined()
    expect(body.batch[0].properties.distinct_id).toBeTruthy()
    expect(body.batch[0].properties.extension_version).toBe("2.1.0")
  })
})
