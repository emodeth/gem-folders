// Export actions that touch the browser (download, DOM). All local.

import { downloadTextFile, todayStamp } from "./download"
import {
  collectFolderChats,
  conversationToMarkdown,
  folderToCsv,
  folderToMarkdown,
  safeFilename,
  type ConversationLabels
} from "./exportFormat"
import { readOpenConversation } from "./geminiConversation"
import type { Folder } from "./storage"

export type FolderExportFormat = "markdown" | "csv"

/** Returns false when the folder has no chats (nothing is downloaded). */
export const exportFolderChatList = (folder: Folder, format: FolderExportFormat): boolean => {
  if (collectFolderChats(folder).length === 0) return false
  const base = `${safeFilename(folder.name, "folder")}-${todayStamp()}`
  if (format === "csv") {
    // BOM so spreadsheet apps detect UTF-8.
    downloadTextFile(`${base}.csv`, `﻿${folderToCsv(folder)}`, "text/csv")
  } else {
    downloadTextFile(`${base}.md`, folderToMarkdown(folder), "text/markdown")
  }
  return true
}

export type OpenChatExportResult = "ok" | "unsupported" | "empty"

export const exportOpenChatMarkdown = (labels: ConversationLabels): OpenChatExportResult => {
  const result = readOpenConversation()
  if (result.status !== "ok") return result.status
  const { conversation } = result
  const name = `${safeFilename(conversation.title, "gemini-chat")}-${todayStamp()}.md`
  downloadTextFile(name, conversationToMarkdown(conversation, labels), "text/markdown")
  return "ok"
}
