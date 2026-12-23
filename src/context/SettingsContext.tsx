
import React, { createContext, useContext, useEffect, useRef, useState } from "react"
import type { ReactNode } from "react"
import { getSettings, saveSettings, type Settings, DEFAULT_SETTINGS } from "~lib/settings"

interface SettingsContextType {
  settings: Settings
  updateSettings: (newSettings: Partial<Settings>) => Promise<void>
  isLoading: boolean
}

export const SettingsContext = createContext<SettingsContextType | undefined>(undefined)

export const SettingsProvider: React.FC<{ children: ReactNode; initialSettings?: Settings }> = ({
  children,
  initialSettings
}) => {
  const [settings, setSettings] = useState<Settings>(initialSettings || DEFAULT_SETTINGS)
  const settingsRef = useRef(settings)
  const [isLoading, setIsLoading] = useState(!initialSettings)

  useEffect(() => {
    if (!initialSettings) {
      getSettings().then((loadedSettings) => {
        settingsRef.current = loadedSettings
        setSettings(loadedSettings)
        setIsLoading(false)
      })
    }

    const handleStorageChange = (changes: { [key: string]: chrome.storage.StorageChange }, areaName: string) => {
      if (areaName === "local" && changes["gemfolders-organizer-settings"]) {
        const newValue = changes["gemfolders-organizer-settings"].newValue
        if (newValue) {
          const updatedSettings = { ...DEFAULT_SETTINGS, ...newValue }
          settingsRef.current = updatedSettings
          setSettings(updatedSettings)
        }
      }
    }

    chrome.storage.onChanged.addListener(handleStorageChange)

    return () => {
      chrome.storage.onChanged.removeListener(handleStorageChange)
    }
  }, [])

  const updateSettings = async (newSettings: Partial<Settings>) => {
    const updated = { ...settingsRef.current, ...newSettings }
    settingsRef.current = updated
    setSettings(updated)
    await saveSettings(updated)
  }

  return (
    <SettingsContext.Provider value={{ settings, updateSettings, isLoading }}>
      {children}
    </SettingsContext.Provider>
  )
}

export const useSettings = () => {
  const context = useContext(SettingsContext)
  if (!context) {
    throw new Error("useSettings must be used within a SettingsProvider")
  }
  return context
}
