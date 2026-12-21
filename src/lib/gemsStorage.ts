import { sanitizeGemsOrganization, type GemsOrganization } from "./gemsOrganization"

// Local only for now (see docs/GEMS_ORGANIZATION.md).
const STORAGE_KEY = "gemfolders-gems"

export const getGemsOrganization = async (): Promise<GemsOrganization> =>
  new Promise((resolve) => {
    chrome.storage.local.get([STORAGE_KEY], (result) => {
      resolve(sanitizeGemsOrganization(result[STORAGE_KEY]))
    })
  })

export const saveGemsOrganization = async (org: GemsOrganization): Promise<void> =>
  new Promise((resolve) => {
    chrome.storage.local.set({ [STORAGE_KEY]: org }, () => resolve())
  })

export const onGemsOrganizationChanged = (
  callback: (org: GemsOrganization) => void
): (() => void) => {
  const listener = (
    changes: Record<string, chrome.storage.StorageChange>,
    areaName: string
  ) => {
    if (areaName === "local" && changes[STORAGE_KEY]) {
      callback(sanitizeGemsOrganization(changes[STORAGE_KEY].newValue))
    }
  }
  chrome.storage.onChanged.addListener(listener)
  return () => chrome.storage.onChanged.removeListener(listener)
}
