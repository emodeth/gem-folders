import { consumeTrialRequest, requestTrial, TRIAL_INTENT_KEY } from "./trialIntent"

const store: Record<string, unknown> = {}
const HOUR = 60 * 60 * 1000

beforeEach(() => {
  delete store[TRIAL_INTENT_KEY]
  ;(globalThis as any).chrome = {
    storage: {
      local: {
        set: async (items: object) => void Object.assign(store, items),
        get: async (keys: string[]) =>
          Object.fromEntries(keys.filter((k) => k in store).map((k) => [k, store[k]])),
        remove: async (key: string) => void delete store[key]
      }
    }
  }
})

describe("trial request", () => {
  it("is consumed exactly once", async () => {
    await requestTrial(1000)
    expect(await consumeTrialRequest(1000 + HOUR)).toBe(true)
    expect(await consumeTrialRequest(1000 + HOUR)).toBe(false)
  })

  it("drops requests older than a day", async () => {
    await requestTrial(1000)
    expect(await consumeTrialRequest(1000 + 25 * HOUR)).toBe(false)
    expect(store).toEqual({})
  })

  it("does nothing when the trial was not requested", async () => {
    expect(await consumeTrialRequest()).toBe(false)
  })
})
