import { MoreVertical } from "lucide-react"
import React, { useEffect, useMemo } from "react"

import { BookmarkContext } from "../context/BookmarkContext"
import { ChatContext } from "../context/ChatContext"
import { FolderContext } from "../context/FolderContext"
import { ModalContext } from "../context/ModalContext"
import { PromptContext } from "../context/PromptContext"
import { SettingsContext } from "../context/SettingsContext"
import { SubscriptionContext } from "../context/SubscriptionContext"
import { TierLimitsContext } from "../context/TierLimitsContext"
import { translate, type Language } from "../lib/i18n"
import {
  ADD_TO_FOLDER_MENU_LABEL,
  getBookmarkMenuIconSvg,
  getBookmarkMenuLabel,
  getFolderMenuIconSvg
} from "../lib/lucideMenuIcons"
import type { SavedPrompt } from "../lib/prompts"
import { DEFAULT_SETTINGS } from "../lib/settings"
import type { Folder } from "../lib/storage"
import { FolderWidgetBody } from "./GeminiFolderWidget"
import CreateFolderModal from "./modals/CreateFolderModal"
import { PromptPickerPanel, SELECT_SIDEBAR_TAB_EVENT } from "./PromptPicker"
import Sidebar from "./Sidebar"

export type PreviewFeature = "folders" | "add" | "bookmarks" | "prompts"

type ContextValue<C> = C extends React.Context<infer V> ? NonNullable<V> : never

const noop = () => {}
const asyncNoop = async () => {}

// How far the window slides when it doesn't fit: the sidebar for folders and
// bookmarks, Gemini's chat list for the menu, its prompt box for the picker.
const OFFSETS: Record<PreviewFeature, string> = {
  folders: "-9999px",
  add: "0px",
  bookmarks: "-9999px",
  prompts: "-249px"
}

const SIDEBAR_TABS: Record<PreviewFeature, string> = {
  folders: "folders",
  add: "folders",
  bookmarks: "bookmarks",
  prompts: "prompts"
}

// Where the "+" button of the folder section sits in this window.
const CREATE_BUTTON = { left: 204, right: 232, top: 56, bottom: 84, width: 28, height: 28 }

const MENU_ITEMS = [
  { label: getBookmarkMenuLabel(false), icon: getBookmarkMenuIconSvg(false), active: false },
  { label: ADD_TO_FOLDER_MENU_LABEL, icon: getFolderMenuIconSvg(false), active: true }
]

const Placeholder = ({ width }: { width: number }) => (
  <span
    className="organizer-block organizer-h-2 organizer-rounded-full organizer-bg-bg-hover"
    style={{ width }}
  />
)

const sampleData = (language: Language) => {
  const t = (key: Parameters<typeof translate>[1]) => translate(language, key)
  const chat = (id: string, name: string): Folder => ({ id, name, type: "chat", children: [] })
  const rome = t("welcomeDemoChatTravel")
  const hotels = t("welcomeDemoChatHotel")
  const report = t("welcomeDemoChatWork")
  const folders: Folder[] = [
    {
      id: "travel",
      name: t("welcomeDemoFolderTravel"),
      type: "folder",
      color: "#1976d2",
      children: [chat("rome", rome), chat("hotels", hotels)]
    },
    {
      id: "work",
      name: t("welcomeDemoFolderWork"),
      type: "folder",
      color: "#388e3c",
      children: [chat("report", report)]
    }
  ]
  const prompt = (id: string, title: string, text: string): SavedPrompt => ({
    id,
    title,
    text,
    createdAt: 0,
    updatedAt: 0
  })
  return {
    folders,
    chats: [rome, hotels, report],
    bookmarks: [
      { id: "rome", title: rome, url: "#", bookmarkedAt: 0 },
      { id: "hotels", title: hotels, url: "#", bookmarkedAt: 0 },
      { id: "report", title: report, url: "#", bookmarkedAt: 0 }
    ],
    prompts: [
      prompt("p1", t("welcomeDemoPrompt1"), t("welcomeDemoPrompt1Text")),
      prompt("p2", t("welcomeDemoPrompt2"), t("welcomeDemoPrompt2Text"))
    ]
  }
}

const closedMenu = { isOpen: false, x: 0, y: 0 }

/** Feeds the real components sample data; every action does nothing. */
const SampleProviders: React.FC<{
  language: Language
  data: ReturnType<typeof sampleData>
  children: React.ReactNode
}> = ({ language, data, children }) => {
  const settings: ContextValue<typeof SettingsContext> = {
    settings: { ...DEFAULT_SETTINGS, language },
    updateSettings: asyncNoop,
    isLoading: false
  }
  const modal: ContextValue<typeof ModalContext> = {
    type: "createFolder",
    isOpen: false,
    data: { anchorRect: CREATE_BUTTON, placement: "right-start" },
    onOpen: noop,
    onClose: noop
  }
  const folder: ContextValue<typeof FolderContext> = {
    folders: data.folders,
    setFolders: noop,
    onCreate: async () => null,
    onMove: asyncNoop,
    onAddChatsToFolder: asyncNoop,
    onBulkMove: async () => false,
    onRemoveChats: asyncNoop,
    loading: false,
    refreshFolders: asyncNoop,
    contextMenu: { ...closedMenu, folderId: "", folderName: "", folderColor: "", itemCount: 0 },
    openContextMenu: noop,
    closeContextMenu: noop,
    handleAddSubfolder: noop,
    handleAddChat: noop,
    handleRename: noop,
    handleChangeColor: noop,
    handleDelete: noop
  }
  const chat: ContextValue<typeof ChatContext> = {
    chatContextMenu: { ...closedMenu, chatId: "", chatName: "", chatUrl: "", folderId: null },
    openChatContextMenu: noop,
    closeChatContextMenu: noop,
    handleChatMoveTo: noop,
    handleChatRename: noop,
    handleChatDelete: noop,
    handleChatBookmark: noop,
    onRenameChat: async () => [],
    onDeleteChat: async () => [],
    onDeleteChatFromFolder: async () => []
  }
  const bookmark: ContextValue<typeof BookmarkContext> = {
    bookmarks: data.bookmarks,
    isLoading: false,
    addBookmark: asyncNoop,
    removeBookmark: asyncNoop,
    isBookmarked: () => true,
    toggleBookmark: asyncNoop
  }
  const prompt: ContextValue<typeof PromptContext> = {
    prompts: data.prompts,
    isLoading: false,
    createPrompt: async () => data.prompts[0],
    editPrompt: asyncNoop,
    deletePrompt: asyncNoop
  }
  const subscription: ContextValue<typeof SubscriptionContext> = {
    userAccess: null,
    isLoading: false,
    isPro: false,
    accessLevel: "free",
    isTrial: false,
    trialEndsAt: null,
    trialAvailable: false,
    startTrial: async () => ({ granted: false }),
    refreshSubscription: asyncNoop
  }
  const limits: ContextValue<typeof TierLimitsContext> = {
    totalFolderCount: data.folders.length,
    bookmarkCount: data.bookmarks.length,
    promptCount: data.prompts.length,
    isLoggedIn: false,
    hasUnlimitedAccess: true,
    maxPrompts: Infinity,
    canCreateFolder: () => true,
    canCreateSubfolder: () => true,
    canBookmark: () => true,
    canCreatePrompt: () => true,
    showPaywall: noop,
    showSignInPaywall: noop,
    getFolderDepth: () => 0
  }

  return (
    <SettingsContext.Provider value={settings}>
      <SubscriptionContext.Provider value={subscription}>
        <ModalContext.Provider value={modal}>
          <FolderContext.Provider value={folder}>
            <BookmarkContext.Provider value={bookmark}>
              <ChatContext.Provider value={chat}>
                <PromptContext.Provider value={prompt}>
                  <TierLimitsContext.Provider value={limits}>
                    {children}
                  </TierLimitsContext.Provider>
                </PromptContext.Provider>
              </ChatContext.Provider>
            </BookmarkContext.Provider>
          </FolderContext.Provider>
        </ModalContext.Provider>
      </SubscriptionContext.Provider>
    </SettingsContext.Provider>
  )
}

/** Shows the sample folders expanded; used for the sidebar only. */
const WithOpenFolders: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const value = React.useContext(FolderContext)
  return (
    <FolderContext.Provider value={value && { ...value, initialOpenIds: ["travel", "work"] }}>
      {children}
    </FolderContext.Provider>
  )
}

/**
 * A Gemini window running the real sidebar, folder section, folder popover
 * and prompt picker on sample data. Purely a picture: it can't be focused,
 * clicked or read by assistive technology.
 */
const WelcomePreview: React.FC<{ feature: PreviewFeature; language: Language }> = ({
  feature,
  language
}) => {
  const data = useMemo(() => sampleData(language), [language])

  useEffect(() => {
    globalThis.dispatchEvent(
      new CustomEvent(SELECT_SIDEBAR_TAB_EVENT, { detail: { tab: SIDEBAR_TABS[feature] } })
    )
  }, [feature])

  return (
    <div
      aria-hidden="true"
      // React 18 has no `inert` prop type; the attribute itself works.
      {...{ inert: "" }}
      data-preview={feature}
      className="welcome-mock organizer-flex organizer-select-none organizer-text-text-primary"
      // The transform makes the real sidebar's `position: fixed` stay inside.
      style={{ "--mock-offset": OFFSETS[feature], transform: "translateZ(0)" } as React.CSSProperties}>
      <SampleProviders language={language} data={data}>
        <div
          className="organizer-relative organizer-w-[240px] organizer-shrink-0"
          style={{ background: "var(--mock-nav)" }}>
          <div className="organizer-flex organizer-h-[52px] organizer-items-center organizer-px-[14px]">
            <Placeholder width={92} />
          </div>
          <FolderWidgetBody />
          <div className="organizer-px-2 organizer-pt-4">
            {data.chats.map((title, index) => {
              const active = feature === "add" && index === 0
              return (
                <div
                  key={title}
                  className={`organizer-flex organizer-h-8 organizer-items-center organizer-rounded-full organizer-px-3 organizer-text-sm ${
                    active ? "organizer-bg-bg-hover" : ""
                  }`}>
                  <span className="organizer-min-w-0 organizer-flex-1 organizer-truncate">{title}</span>
                  {active && <MoreVertical size={16} />}
                </div>
              )
            })}
          </div>
        </div>

        <div
          className="organizer-relative organizer-flex organizer-flex-1 organizer-flex-col organizer-justify-end organizer-p-5"
          style={{ background: "var(--mock-page)", marginRight: 340 }}>
          <div
            className="organizer-flex organizer-h-14 organizer-items-center organizer-rounded-[28px] organizer-border organizer-border-border-subtle organizer-px-5 organizer-text-[15px]"
            style={{ background: "var(--mock-prompt-box)" }}>
            {feature === "prompts" ? "/" : <Placeholder width={120} />}
            {feature === "prompts" && (
              <span className="organizer-ml-0.5 organizer-h-5 organizer-w-px organizer-bg-primary" />
            )}
          </div>
        </div>

        <WithOpenFolders>
          <Sidebar isOpen onClose={noop} />
        </WithOpenFolders>

        {feature === "folders" && <CreateFolderModal />}

        {feature === "add" && (
          <div
            className="organizer-absolute organizer-left-[128px] organizer-top-[260px] organizer-z-10 organizer-w-[200px] organizer-rounded-xl organizer-border organizer-border-border-subtle organizer-bg-bg-popover organizer-py-2"
            style={{ boxShadow: "var(--shadow-popover)" }}>
            {MENU_ITEMS.map(({ label, icon, active }) => (
              <div
                key={label}
                className={`organizer-flex organizer-h-9 organizer-items-center organizer-gap-3 organizer-px-3 organizer-text-sm ${
                  active ? "organizer-bg-bg-hover" : ""
                }`}>
                <span
                  className="organizer-flex organizer-w-5 organizer-justify-center"
                  dangerouslySetInnerHTML={{ __html: icon }}
                />
                {label}
              </div>
            ))}
            {[72, 56].map((width) => (
              <div
                key={width}
                className="organizer-flex organizer-h-9 organizer-items-center organizer-gap-3 organizer-px-3">
                <span className="organizer-ml-0.5 organizer-h-4 organizer-w-4 organizer-rounded organizer-bg-bg-hover" />
                <Placeholder width={width} />
              </div>
            ))}
          </div>
        )}

        {feature === "prompts" && (
          <PromptPickerPanel
            prompts={data.prompts}
            results={data.prompts}
            query=""
            selected={0}
            style={{ left: 260, right: 360, bottom: 84 }}
            onQueryChange={noop}
            onSelect={noop}
            onInsert={noop}
            onManage={noop}
          />
        )}
      </SampleProviders>
    </div>
  )
}

export default WelcomePreview
