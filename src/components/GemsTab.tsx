import { Gem, Pin, PinOff, Plus, RefreshCw, Trash2, X } from "lucide-react"
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react"
import toast from "react-hot-toast"
import { v4 as uuidv4 } from "uuid"

import { useTierLimits } from "~context/TierLimitsContext"
import { readGemsList, type ReadGemsResult } from "~lib/geminiGems"
import {
  assignGem,
  createGemFolder,
  deleteGemFolder,
  emptyGemsOrganization,
  folderOfGem,
  forgetGem,
  groupGems,
  rememberGems,
  togglePin,
  type GemsOrganization,
  type GroupedGem
} from "~lib/gemsOrganization"
import {
  getGemsOrganization,
  onGemsOrganizationChanged,
  saveGemsOrganization
} from "~lib/gemsStorage"
import { useI18n } from "~lib/i18n"

import Tooltip from "./Tooltip"
import { Button } from "./ui/Button"
import { Input } from "./ui/Input"

const iconButton =
  "organizer-rounded organizer-p-1 organizer-text-text-secondary hover:organizer-text-text-primary"

/** Pro: folders and pins for Gemini Gems, keyed by the Gem id from the URL. */
const GemsTab: React.FC = () => {
  const { t } = useI18n()
  const { hasUnlimitedAccess, showPaywall } = useTierLimits()
  const [org, setOrg] = useState<GemsOrganization>(emptyGemsOrganization)
  const [read, setRead] = useState<ReadGemsResult>({ status: "unsupported" })
  const [newFolderName, setNewFolderName] = useState("")
  const orgRef = useRef(org)
  orgRef.current = org

  const update = useCallback(async (next: GemsOrganization) => {
    orgRef.current = next
    setOrg(next)
    await saveGemsOrganization(next)
  }, [])

  const refresh = useCallback(async () => {
    const result = readGemsList()
    setRead(result)
    const stored = await getGemsOrganization()
    const next = result.status === "ok" ? rememberGems(stored, result.gems) : stored
    if (next !== stored) await saveGemsOrganization(next)
    orgRef.current = next
    setOrg(next)
  }, [])

  useEffect(() => {
    void refresh()
    return onGemsOrganizationChanged((next) => {
      orgRef.current = next
      setOrg(next)
    })
  }, [refresh])

  const live = useMemo(() => (read.status === "ok" ? read.gems : []), [read])
  const grouped = useMemo(() => groupGems(live, org), [live, org])

  const requirePro = () => {
    if (hasUnlimitedAccess) return true
    showPaywall("pro feature")
    return false
  }

  const handleCreateFolder = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!requirePro() || !newFolderName.trim()) return
    await update(createGemFolder(orgRef.current, uuidv4(), newFolderName))
    setNewFolderName("")
  }

  const handleDeleteFolder = async (id: string) => {
    await update(deleteGemFolder(orgRef.current, id))
    toast.success(t("gemFolderDeleted"))
  }

  const openGem = (gem: GroupedGem) => {
    globalThis.location.href = new URL(gem.href, globalThis.location.origin).href
  }

  const renderGem = (gem: GroupedGem) => {
    const isPinned = org.pinned.includes(gem.id)
    return (
      <li
        key={gem.id}
        className="organizer-group organizer-flex organizer-items-center organizer-gap-2 organizer-rounded-lg organizer-px-2 organizer-py-1.5 hover:organizer-bg-bg-surface-hover">
        <Gem size={14} className="organizer-shrink-0 organizer-text-text-secondary" />
        <button
          type="button"
          onClick={() => openGem(gem)}
          className={`organizer-flex-1 organizer-min-w-0 organizer-truncate organizer-text-left organizer-text-sm ${
            gem.live ? "organizer-text-text-primary" : "organizer-text-text-muted organizer-italic"
          }`}>
          {gem.title}
        </button>
        <select
          aria-label={t("moveGemTo")}
          value={folderOfGem(org, gem.id) ?? ""}
          onChange={(e) => {
            if (!requirePro()) return
            void update(assignGem(orgRef.current, gem.id, e.target.value || null))
          }}
          className="organizer-max-w-[96px] organizer-rounded organizer-bg-bg-input organizer-px-1 organizer-py-0.5 organizer-text-xs organizer-text-text-secondary">
          <option value="">{t("noGemFolder")}</option>
          {org.folders.map((folder) => (
            <option key={folder.id} value={folder.id}>
              {folder.name}
            </option>
          ))}
        </select>
        <Tooltip text={isPinned ? t("unpinGem") : t("pinGem")} position="left">
          <button
            type="button"
            aria-label={isPinned ? t("unpinGem") : t("pinGem")}
            className={iconButton}
            onClick={() => requirePro() && void update(togglePin(orgRef.current, gem.id))}>
            {isPinned ? <PinOff size={14} /> : <Pin size={14} />}
          </button>
        </Tooltip>
        {!gem.live && (
          <Tooltip text={t("forgetGem")} position="left">
            <button
              type="button"
              aria-label={t("forgetGem")}
              className={iconButton}
              onClick={() => void update(forgetGem(orgRef.current, gem.id))}>
              <X size={14} />
            </button>
          </Tooltip>
        )}
      </li>
    )
  }

  const sectionTitle =
    "organizer-mt-3 organizer-mb-1 organizer-px-2 organizer-text-xs organizer-font-semibold organizer-uppercase organizer-tracking-wide organizer-text-text-secondary"

  const notice =
    read.status === "unsupported"
      ? t("gemsUnsupported")
      : read.status === "notFound"
        ? t("gemsNotFound")
        : live.length === 0
          ? t("gemsEmpty")
          : null

  return (
    <div className="organizer-flex organizer-flex-col organizer-h-full">
      <form onSubmit={handleCreateFolder} className="organizer-flex organizer-items-center organizer-gap-2 organizer-mb-2">
        <Input
          value={newFolderName}
          maxLength={60}
          variant="ghost"
          placeholder={t("newGemFolder")}
          onChange={(e) => setNewFolderName(e.target.value)}
        />
        <Tooltip text={t("newGemFolder")} position="bottom">
          <Button type="submit" variant="icon" aria-label={t("newGemFolder")}>
            <Plus size={18} />
          </Button>
        </Tooltip>
        <Tooltip text={t("refreshGems")} position="bottom">
          <Button type="button" variant="icon" aria-label={t("refreshGems")} onClick={() => void refresh()}>
            <RefreshCw size={16} />
          </Button>
        </Tooltip>
      </form>

      {notice && (
        <p className="organizer-rounded-lg organizer-bg-bg-card organizer-px-3 organizer-py-2 organizer-text-xs organizer-text-text-secondary">
          {notice}
        </p>
      )}

      <div className="organizer-flex-1 organizer-overflow-y-auto">
        {grouped.pinned.length > 0 && (
          <>
            <h3 className={sectionTitle}>{t("pinnedGems")}</h3>
            <ul>{grouped.pinned.map(renderGem)}</ul>
          </>
        )}

        {grouped.folders.map(({ folder, gems }) => (
          <section key={folder.id}>
            <div className="organizer-flex organizer-items-center organizer-justify-between">
              <h3 className={sectionTitle}>{folder.name}</h3>
              <Tooltip text={t("deleteGemFolder")} position="left">
                <button
                  type="button"
                  aria-label={t("deleteGemFolder")}
                  className={iconButton}
                  onClick={() => void handleDeleteFolder(folder.id)}>
                  <Trash2 size={14} />
                </button>
              </Tooltip>
            </div>
            <ul>{gems.map(renderGem)}</ul>
          </section>
        ))}

        {grouped.unfiled.length > 0 && (
          <>
            <h3 className={sectionTitle}>{t("unfiledGems")}</h3>
            <ul>{grouped.unfiled.map(renderGem)}</ul>
          </>
        )}
      </div>
    </div>
  )
}

export default GemsTab
