// Gems organization: pure helpers (no chrome or React APIs). Folders and pins
// are keyed by the Gem id from the URL, never by the Gem's name.
// See docs/GEMS_ORGANIZATION.md.

export interface GemRef {
  id: string
  title: string
  href: string
}

export interface GemFolder {
  id: string
  name: string
  gemIds: string[]
}

export interface GemsOrganization {
  version: 1
  folders: GemFolder[]
  pinned: string[]
  known: Record<string, { title: string; seenAt: number }>
}

export const emptyGemsOrganization = (): GemsOrganization => ({
  version: 1,
  folders: [],
  pinned: [],
  known: {}
})

const GEM_PATH = /^\/gem\/([^/?#]+)/

/** `/gem/<gemId>` or `/gem/<gemId>/<chatId>` -> `<gemId>`. */
export function extractGemIdFromHref(href: string, base = "https://gemini.google.com"): string | null {
  if (!href) return null
  try {
    const match = GEM_PATH.exec(new URL(href, base).pathname)
    return match?.[1] ? decodeURIComponent(match[1]) : null
  } catch {
    return null
  }
}

export function sanitizeGemsOrganization(value: unknown): GemsOrganization {
  const org = emptyGemsOrganization()
  if (!value || typeof value !== "object") return org
  const raw = value as Record<string, unknown>
  const seenGems = new Set<string>()
  if (Array.isArray(raw.folders)) {
    for (const f of raw.folders) {
      if (!f || typeof f !== "object") continue
      const folder = f as Record<string, unknown>
      if (typeof folder.id !== "string" || typeof folder.name !== "string") continue
      const gemIds = Array.isArray(folder.gemIds)
        ? folder.gemIds.filter((id): id is string => typeof id === "string" && !seenGems.has(id))
        : []
      gemIds.forEach((id) => seenGems.add(id))
      org.folders.push({ id: folder.id, name: folder.name, gemIds })
    }
  }
  if (Array.isArray(raw.pinned)) {
    org.pinned = [...new Set(raw.pinned.filter((id): id is string => typeof id === "string"))]
  }
  if (raw.known && typeof raw.known === "object") {
    for (const [id, info] of Object.entries(raw.known as Record<string, unknown>)) {
      const entry = info as { title?: unknown; seenAt?: unknown } | null
      if (entry && typeof entry.title === "string") {
        org.known[id] = { title: entry.title, seenAt: typeof entry.seenAt === "number" ? entry.seenAt : 0 }
      }
    }
  }
  return org
}

export function createGemFolder(org: GemsOrganization, id: string, name: string): GemsOrganization {
  const trimmed = name.trim().slice(0, 60)
  if (!trimmed) return org
  return { ...org, folders: [...org.folders, { id, name: trimmed, gemIds: [] }] }
}

export function renameGemFolder(org: GemsOrganization, id: string, name: string): GemsOrganization {
  const trimmed = name.trim().slice(0, 60)
  if (!trimmed) return org
  return { ...org, folders: org.folders.map((f) => (f.id === id ? { ...f, name: trimmed } : f)) }
}

/** Deleting a folder only ungroups its Gems; nothing happens to the Gems in Gemini. */
export function deleteGemFolder(org: GemsOrganization, id: string): GemsOrganization {
  return { ...org, folders: org.folders.filter((f) => f.id !== id) }
}

/** Puts a Gem in one folder (or none with `folderId = null`). */
export function assignGem(org: GemsOrganization, gemId: string, folderId: string | null): GemsOrganization {
  return {
    ...org,
    folders: org.folders.map((f) => {
      const without = f.gemIds.filter((id) => id !== gemId)
      return f.id === folderId ? { ...f, gemIds: [...without, gemId] } : { ...f, gemIds: without }
    })
  }
}

export function togglePin(org: GemsOrganization, gemId: string): GemsOrganization {
  const pinned = org.pinned.includes(gemId)
    ? org.pinned.filter((id) => id !== gemId)
    : [...org.pinned, gemId]
  return { ...org, pinned }
}

/** Forgets an orphaned Gem everywhere (pins, folders, known names). */
export function forgetGem(org: GemsOrganization, gemId: string): GemsOrganization {
  const known = { ...org.known }
  delete known[gemId]
  return {
    ...org,
    pinned: org.pinned.filter((id) => id !== gemId),
    folders: org.folders.map((f) => ({ ...f, gemIds: f.gemIds.filter((id) => id !== gemId) })),
    known
  }
}

/** Records the names of Gems currently visible, for the fallback list. */
export function rememberGems(org: GemsOrganization, gems: GemRef[], now = Date.now()): GemsOrganization {
  if (gems.length === 0) return org
  const known = { ...org.known }
  let changed = false
  for (const gem of gems) {
    if (known[gem.id]?.title !== gem.title) changed = true
    known[gem.id] = { title: gem.title, seenAt: now }
  }
  return changed ? { ...org, known } : org
}

export const folderOfGem = (org: GemsOrganization, gemId: string): string | null =>
  org.folders.find((f) => f.gemIds.includes(gemId))?.id ?? null

export interface GroupedGem extends GemRef {
  /** False when the Gem was not found on the page (shown from `known`). */
  live: boolean
}

export interface GroupedGems {
  pinned: GroupedGem[]
  folders: { folder: GemFolder; gems: GroupedGem[] }[]
  unfiled: GroupedGem[]
}

/**
 * Groups the live Gems plus every organized-but-not-visible Gem (from
 * `known`). Pinned Gems also stay listed in their folder.
 */
export function groupGems(live: GemRef[], org: GemsOrganization): GroupedGems {
  const byId = new Map<string, GroupedGem>()
  for (const gem of live) byId.set(gem.id, { ...gem, live: true })
  const resolve = (id: string): GroupedGem | null => {
    const found = byId.get(id)
    if (found) return found
    const known = org.known[id]
    return known ? { id, title: known.title, href: `/gem/${encodeURIComponent(id)}`, live: false } : null
  }

  const filed = new Set<string>()
  const folders = org.folders.map((folder) => ({
    folder,
    gems: folder.gemIds
      .map((id) => {
        filed.add(id)
        return resolve(id)
      })
      .filter((g): g is GroupedGem => g !== null)
  }))

  return {
    pinned: org.pinned.map(resolve).filter((g): g is GroupedGem => g !== null),
    folders,
    unfiled: live.filter((g) => !filed.has(g.id)).map((g) => byId.get(g.id) as GroupedGem)
  }
}
