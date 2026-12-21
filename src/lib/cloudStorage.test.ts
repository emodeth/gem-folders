const single = jest.fn()
const upsertSelect = jest.fn(() => ({ single }))
const upsert = jest.fn(() => ({ select: upsertSelect }))
const eq = jest.fn(() => ({ single }))
const select = jest.fn(() => ({ eq }))
const from = jest.fn(() => ({ select, upsert }))

jest.mock("./supabase", () => ({
  supabase: { from, auth: { getSession: jest.fn() } }
}))

import {
  isCloudSyncAvailable,
  isMissingTableError,
  pullPrompts,
  pushPrompts
} from "./cloudStorage"

const store: Record<string, unknown> = {}
;(globalThis as unknown as { chrome: unknown }).chrome = {
  storage: {
    local: {
      get: (keys: string[], cb: (r: Record<string, unknown>) => void) =>
        cb(Object.fromEntries(keys.map((k) => [k, store[k]]))),
      set: (items: Record<string, unknown>, cb: () => void) => {
        Object.assign(store, items)
        cb()
      }
    }
  }
}

describe("isMissingTableError", () => {
  it("recognises PostgREST and Postgres missing-table errors", () => {
    expect(isMissingTableError({ code: "PGRST205", message: "" })).toBe(true)
    expect(isMissingTableError({ code: "42P01", message: "" })).toBe(true)
    expect(
      isMissingTableError({ message: "Could not find the table 'public.user_prompts' in the schema cache" })
    ).toBe(true)
    expect(isMissingTableError({ code: "PGRST116", message: "no rows" })).toBe(false)
    expect(isMissingTableError(null)).toBe(false)
  })
})

describe("prompts sync without the user_prompts table", () => {
  const consoleError = jest.spyOn(console, "error").mockImplementation(() => undefined)

  afterAll(() => consoleError.mockRestore())

  it("pull degrades to an error result and disables further sync quietly", async () => {
    single.mockResolvedValueOnce({
      data: null,
      error: { code: "PGRST205", message: "Could not find the table" }
    })

    await expect(pullPrompts("user-1")).resolves.toEqual({ status: "error" })
    expect(from).toHaveBeenCalledWith("user_prompts")
    expect(isCloudSyncAvailable("prompts")).toBe(false)
    expect(consoleError).not.toHaveBeenCalled()

    from.mockClear()
    await pushPrompts("user-1", [])
    await expect(pullPrompts("user-1")).resolves.toEqual({ status: "error" })
    expect(from).not.toHaveBeenCalled()
  })

  it("keeps folders sync unaffected", () => {
    expect(isCloudSyncAvailable("folders")).toBe(true)
  })
})
