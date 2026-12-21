// Bulk actions on the folder tree: pure helpers (no chrome or React APIs).

import type { Folder } from "./storage"

interface IndexEntry {
  node: Folder
  parentId: string | null
  /** Ancestor folder ids, nearest first. */
  ancestors: string[]
}

export const indexTree = (folders: Folder[]): Map<string, IndexEntry> => {
  const index = new Map<string, IndexEntry>()
  const walk = (nodes: Folder[], parentId: string | null, ancestors: string[]) => {
    for (const node of nodes) {
      index.set(node.id, { node, parentId, ancestors })
      if (node.children?.length) walk(node.children, node.id, [node.id, ...ancestors])
    }
  }
  walk(folders, null, [])
  return index
}

/**
 * Drops unknown ids and ids whose ancestor is also selected (moving or
 * removing the ancestor already covers them). Keeps tree order.
 */
export function normalizeSelection(folders: Folder[], ids: Iterable<string>): string[] {
  const index = indexTree(folders)
  const selected = new Set([...ids].filter((id) => index.has(id)))
  const order = [...index.keys()]
  return order.filter(
    (id) => selected.has(id) && !index.get(id)!.ancestors.some((a) => selected.has(a))
  )
}

export interface SelectionSummary {
  total: number
  chats: number
  folders: number
  /** Selected chats that live inside a folder (removable). */
  chatIdsInFolders: string[]
}

export function summarizeSelection(folders: Folder[], ids: Iterable<string>): SelectionSummary {
  const index = indexTree(folders)
  const summary: SelectionSummary = { total: 0, chats: 0, folders: 0, chatIdsInFolders: [] }
  for (const id of new Set(ids)) {
    const entry = index.get(id)
    if (!entry) continue
    summary.total += 1
    if (entry.node.type === "chat") {
      summary.chats += 1
      if (entry.parentId) summary.chatIdsInFolders.push(id)
    } else {
      summary.folders += 1
    }
  }
  return summary
}

/** Folders a selection can't move into: the selected folders and everything inside them. */
export function invalidMoveTargets(folders: Folder[], ids: Iterable<string>): Set<string> {
  const index = indexTree(folders)
  const selected = new Set(ids)
  const invalid = new Set<string>()
  for (const [id, entry] of index) {
    if (entry.node.type !== "folder") continue
    if (selected.has(id) || entry.ancestors.some((a) => selected.has(a))) invalid.add(id)
  }
  return invalid
}

export type BulkMovePlan =
  | { ok: true; moveIds: string[]; index: number }
  | { ok: false; reason: "invalidTarget" | "nothingToMove" }

/**
 * What to pass to storage.moveNodes for "move selection into target".
 * Never moves a folder into itself or its own subtree (that would drop it).
 */
export function planBulkMove(
  folders: Folder[],
  ids: Iterable<string>,
  targetId: string
): BulkMovePlan {
  const index = indexTree(folders)
  const target = index.get(targetId)
  if (!target || target.node.type !== "folder") return { ok: false, reason: "invalidTarget" }
  if (invalidMoveTargets(folders, ids).has(targetId)) return { ok: false, reason: "invalidTarget" }

  // Items already directly in the target stay where they are.
  const moveIds = normalizeSelection(folders, ids).filter(
    (id) => index.get(id)!.parentId !== targetId
  )
  if (moveIds.length === 0) return { ok: false, reason: "nothingToMove" }
  return { ok: true, moveIds, index: target.node.children?.length ?? 0 }
}

/** Removes the given chat nodes from wherever they are. Folders are never removed here. */
export function removeChatNodes(folders: Folder[], chatIds: Iterable<string>): Folder[] {
  const ids = new Set(chatIds)
  const walk = (nodes: Folder[]): Folder[] =>
    nodes
      .filter((node) => !(node.type === "chat" && ids.has(node.id)))
      .map((node) =>
        node.children?.length ? { ...node, children: walk(node.children) } : node
      )
  return walk(folders)
}

/** Ctrl (Windows/Linux) or Cmd (macOS) or Shift click. */
export const isMultiSelectClick = (event: {
  metaKey: boolean
  ctrlKey: boolean
  shiftKey: boolean
}) => event.metaKey || event.ctrlKey || event.shiftKey
