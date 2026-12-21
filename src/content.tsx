import cssText from "data-text:~style.css"
import type { PlasmoCSConfig } from "plasmo"
import { useState, useEffect } from "react"
import toast from "react-hot-toast"
import { ModalProvider } from "~context/ModalContext"
import { FolderProvider } from "~context/FolderContext"
import { ChatProvider } from "~context/ChatContext"
import { BookmarkProvider } from "~context/BookmarkContext"
import { ThemeProvider } from "~context/ThemeContext"
import { SettingsProvider } from "~context/SettingsContext"
import { AuthProvider } from "~context/AuthContext"
import { SubscriptionProvider } from "~context/SubscriptionContext"
import { TierLimitsProvider } from "~context/TierLimitsContext"
import { PromptProvider } from "~context/PromptContext"
import { EXPORT_V2_ENABLED, GEMS_FOLDERS_ENABLED, PROMPT_LIBRARY_ENABLED } from "~lib/featureFlags"
import { probeGemsListAnchor } from "~lib/geminiGems"
import { watchDomAnchor } from "~lib/geminiDom"
import { probeConversationAnchor } from "~lib/geminiConversation"
import { ThemeWrapper } from "~components/ThemeWrapper"
import ToastProvider from "~components/ToastProvider"
import DomBreakageNotice from "~components/DomBreakageNotice"
import {
  setupAuthListener,
  setupSidebarActionButtons
} from "~lib/injectSidebarActionButtons"
import { setupFolderWidgetInjection } from "~lib/injectFolderWidget"
import { getSettings } from "~lib/settings"
import { setupDeleteHandler } from "~lib/deleteHandler"
import { setupRenameHandler } from "~lib/renameHandler"

import Sidebar from "./components/Sidebar"
import ModalManager from "./components/ModalManager"
import { TrialEndedNotifier } from "./components/TrialReminders"
import OnboardingTrigger from "./components/OnboardingTrigger"
import SidebarButtonContainer from "./components/SidebarButtonContainer"
import PromptPicker from "./components/PromptPicker"




export const config: PlasmoCSConfig = {
  matches: ["https://gemini.google.com/*"]
}

export const getStyle = (): HTMLStyleElement => {
  const baseFontSize = 16

  let updatedCssText = cssText.replaceAll(":root", ":host(plasmo-csui)")
  const remRegex = /([\d.]+)rem/g
  updatedCssText = updatedCssText.replaceAll(remRegex, (match, remValue) => {
    const pixelsValue = Number.parseFloat(remValue) * baseFontSize

    return `${pixelsValue}px`
  })

  const styleElement = document.createElement("style")

  styleElement.textContent = updatedCssText

  return styleElement
}

const PlasmoOverlay = () => {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false)

  useEffect(() => {
    getSettings().then((settings) => {
      if (settings.openOnStartup) {
        setIsSidebarOpen(true)
      }
    })
  }, [])

  const openSidebar = () => {
    setIsSidebarOpen(true)
  }

  const toggleSidebar = () => {
    setIsSidebarOpen(!isSidebarOpen)
  }

  const closeSidebar = () => {
    setIsSidebarOpen(false)
  }

  useEffect(() => {
    setupSidebarActionButtons()
    setupAuthListener()
  }, [])

  useEffect(() => {
    // Immediate injection attempt
    requestAnimationFrame(() => {
      setupFolderWidgetInjection()
    })
  }, [])

  useEffect(() => {
    // Inert until the conversation selectors are verified (see geminiDom.ts).
    if (EXPORT_V2_ENABLED) return watchDomAnchor("conversation_view", probeConversationAnchor)
  }, [])

  useEffect(() => {
    // Inert until the Gems list selectors are verified (see geminiDom.ts).
    if (GEMS_FOLDERS_ENABLED) return watchDomAnchor("gems_list", probeGemsListAnchor)
  }, [])

  useEffect(() => {
    setupDeleteHandler()
    setupRenameHandler()
  }, [])

  useEffect(() => {
    const handleOpenSidebar = () => {
      openSidebar()
    }

    globalThis.addEventListener("gemfolders-organizer-open-sidebar", handleOpenSidebar)

    return () => {
      globalThis.removeEventListener("gemfolders-organizer-open-sidebar", handleOpenSidebar)
    }
  }, [])

  useEffect(() => {
    const handleBookmarkChange = (event: CustomEvent) => {
      const { action } = event.detail
      if (action === "added") {
        toast.success("Chat bookmarked")
      } else if (action === "removed") {
        toast.success("Bookmark removed")
      }
    }

    globalThis.addEventListener("gemfolders-bookmark-changed", handleBookmarkChange as EventListener)

    return () => {
      globalThis.removeEventListener("gemfolders-bookmark-changed", handleBookmarkChange as EventListener)
    }
  }, [])

  useEffect(() => {
    const handleShowPaywall = (event: CustomEvent) => {
      const { reason } = event.detail || {}
      if (reason) {
        sessionStorage.setItem("gemfolders-paywall-reason", reason)
      }
      openSidebar()
      const modalEvent = reason === "sign-in" ? "gemfolders-open-signin-paywall-modal" : "gemfolders-open-paywall-modal"
      setTimeout(() => {
        globalThis.dispatchEvent(new CustomEvent(modalEvent, { detail: { reason } }))
      }, 100)
    }

    globalThis.addEventListener("gemfolders-show-paywall", handleShowPaywall as EventListener)

    return () => {
      globalThis.removeEventListener("gemfolders-show-paywall", handleShowPaywall as EventListener)
    }
  }, [])

  return (
    <SettingsProvider>
      <AuthProvider>
        <SubscriptionProvider>
          <ThemeProvider>
            <ThemeWrapper>
              <ToastProvider />
              <DomBreakageNotice />
              <ModalProvider>
                <FolderProvider>
                  <BookmarkProvider>
                    <ChatProvider>
                      <PromptProvider>
                      <TierLimitsProvider>
                        <OnboardingTrigger />
                        <TrialEndedNotifier />
                        <SidebarButtonContainer onClick={toggleSidebar} />
                        <Sidebar isOpen={isSidebarOpen} onClose={closeSidebar} />
                        <ModalManager enablePaywallListener={true} />
                        {PROMPT_LIBRARY_ENABLED && <PromptPicker />}
                      </TierLimitsProvider>
                      </PromptProvider>
                    </ChatProvider>
                  </BookmarkProvider>
                </FolderProvider>
              </ModalProvider>
            </ThemeWrapper>
          </ThemeProvider>
        </SubscriptionProvider>
      </AuthProvider>
    </SettingsProvider>
  )
}

export default PlasmoOverlay

