// Usage events derived from storage changes. Only counts are sent.
import { track } from "./analytics"
import type { Folder } from "./storage"

const FIRST_FOLDER_KEY = "gf_first_folder_tracked"

export const countFolders = (nodes: Folder[]): number =>
  nodes.reduce(
    (n, node) =>
      node.type === "folder" ? n + 1 + countFolders(node.children || []) : n,
    0
  )

export const countChatsInFolders = (nodes: Folder[]): number =>
  nodes.reduce(
    (n, node) =>
      node.type === "chat"
        ? n + 1
        : n + countChatsInFolders(node.children || []),
    0
  )

export const depthOf = (nodes: Folder[], id: string, depth = 0): number => {
  for (const node of nodes) {
    if (node.id === id) return depth
    const d = depthOf(node.children || [], id, depth + 1)
    if (d !== -1) return d
  }
  return -1
}

export async function trackFolderCreated(folders: Folder[], newId: string) {
  try {
    track("folder_created", {
      total_folders: countFolders(folders),
      depth: Math.max(0, depthOf(folders, newId))
    })
    const stored = await chrome.storage.local.get([FIRST_FOLDER_KEY])
    if (!stored[FIRST_FOLDER_KEY]) {
      await chrome.storage.local.set({ [FIRST_FOLDER_KEY]: true })
      track("first_folder_created")
    }
  } catch {
    // ignore
  }
}

export function trackChatsAdded(folders: Folder[]) {
  track("chat_added_to_folder", {
    total_chats_in_folders: countChatsInFolders(folders)
  })
}
