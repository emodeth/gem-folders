import {
  invalidMoveTargets,
  isMultiSelectClick,
  normalizeSelection,
  planBulkMove,
  removeChatNodes,
  summarizeSelection
} from "./bulkActions"
import type { Folder } from "./storage"

const chat = (id: string): Folder => ({ id, name: id, type: "chat", children: [] })
const folder = (id: string, children: Folder[] = []): Folder => ({
  id,
  name: id,
  type: "folder",
  children
})

// A
// ├─ a1 (chat)
// └─ B
//    ├─ b1 (chat)
//    └─ C
// D
// └─ d1 (chat)
// root-chat (chat at root)
const tree = (): Folder[] => [
  folder("A", [chat("a1"), folder("B", [chat("b1"), folder("C")])]),
  folder("D", [chat("d1")]),
  chat("root-chat")
]

describe("normalizeSelection", () => {
  it("drops unknown ids and children of selected folders, in tree order", () => {
    expect(normalizeSelection(tree(), ["d1", "b1", "B", "nope", "a1"])).toEqual(["a1", "B", "d1"])
  })
})

describe("summarizeSelection", () => {
  it("counts chats and folders and lists removable chats", () => {
    expect(summarizeSelection(tree(), ["a1", "B", "root-chat", "x"])).toEqual({
      total: 3,
      chats: 2,
      folders: 1,
      chatIdsInFolders: ["a1"]
    })
  })
})

describe("invalidMoveTargets", () => {
  it("excludes selected folders and everything inside them", () => {
    expect([...invalidMoveTargets(tree(), ["B", "d1"])].sort()).toEqual(["B", "C"])
  })
})

describe("planBulkMove", () => {
  it("moves the normalized selection to the end of the target", () => {
    expect(planBulkMove(tree(), ["a1", "b1", "B"], "D")).toEqual({
      ok: true,
      moveIds: ["a1", "B"],
      index: 1
    })
  })

  it("never moves a folder into itself or its subtree", () => {
    expect(planBulkMove(tree(), ["B"], "B")).toEqual({ ok: false, reason: "invalidTarget" })
    expect(planBulkMove(tree(), ["A"], "C")).toEqual({ ok: false, reason: "invalidTarget" })
  })

  it("rejects chats and unknown targets", () => {
    expect(planBulkMove(tree(), ["a1"], "d1")).toEqual({ ok: false, reason: "invalidTarget" })
    expect(planBulkMove(tree(), ["a1"], "zzz")).toEqual({ ok: false, reason: "invalidTarget" })
  })

  it("skips items already in the target", () => {
    expect(planBulkMove(tree(), ["d1"], "D")).toEqual({ ok: false, reason: "nothingToMove" })
    expect(planBulkMove(tree(), ["d1", "root-chat"], "D")).toEqual({
      ok: true,
      moveIds: ["root-chat"],
      index: 1
    })
  })
})

describe("removeChatNodes", () => {
  it("removes chats anywhere without touching folders or the input", () => {
    const input = tree()
    const result = removeChatNodes(input, ["a1", "b1", "B", "root-chat"])
    expect(result).toEqual([
      folder("A", [folder("B", [folder("C")])]),
      folder("D", [chat("d1")])
    ])
    expect(input[0].children).toHaveLength(2)
  })
})

describe("isMultiSelectClick", () => {
  it("accepts Shift, Ctrl and Cmd", () => {
    const base = { metaKey: false, ctrlKey: false, shiftKey: false }
    expect(isMultiSelectClick(base)).toBe(false)
    expect(isMultiSelectClick({ ...base, shiftKey: true })).toBe(true)
    expect(isMultiSelectClick({ ...base, ctrlKey: true })).toBe(true)
    expect(isMultiSelectClick({ ...base, metaKey: true })).toBe(true)
  })
})
