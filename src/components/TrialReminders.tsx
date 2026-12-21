import { Clock, X } from "lucide-react"
import React, { useEffect, useState } from "react"
import toast from "react-hot-toast"

import { useModal } from "../context/ModalContext"
import { useSubscription } from "../context/SubscriptionContext"
import { track } from "../lib/analytics"
import { useI18n } from "../lib/i18n"
import { getTrialPhase } from "../lib/paywall"

// Both keys store trial_used_at values (timestamps), never user identifiers.
const BANNER_DISMISSED_KEY = "gemfolders-trial-reminder-dismissed"
const ENDED_NOTIFIED_KEY = "gemfolders-trial-ended-notified"
// Don't announce trials that ended long before this device first saw it.
const ENDED_NOTICE_WINDOW_MS = 14 * 24 * 60 * 60 * 1000

/** Re-renders periodically so time-based trial phases stay current. */
const useNow = (intervalMs: number) => {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), intervalMs)
    return () => clearInterval(id)
  }, [intervalMs])
  return now
}

/** Calm, dismissible sidebar banner shown in the last 2 days of the trial. */
export const TrialEndingBanner: React.FC = () => {
  const { userAccess } = useSubscription()
  const { onOpen } = useModal()
  const { t } = useI18n()
  const now = useNow(60 * 60 * 1000)
  const [dismissedFor, setDismissedFor] = useState<string | null | undefined>(
    undefined
  )

  useEffect(() => {
    chrome.storage.local.get([BANNER_DISMISSED_KEY], (result) => {
      setDismissedFor(result?.[BANNER_DISMISSED_KEY] ?? null)
    })
  }, [])

  const trialId = userAccess?.trial_used_at ?? null
  const phase = getTrialPhase(userAccess, now)
  if (
    phase.phase !== "ending_soon" ||
    !trialId ||
    dismissedFor === undefined ||
    dismissedFor === trialId
  ) {
    return null
  }

  const dismiss = () => {
    setDismissedFor(trialId)
    chrome.storage.local.set({ [BANNER_DISMISSED_KEY]: trialId })
  }

  return (
    <div
      role="status"
      className="organizer-mb-3 organizer-flex organizer-items-start organizer-gap-2 organizer-rounded-lg organizer-bg-bg-surface-hover organizer-p-3 organizer-text-text-primary">
      <Clock
        size={16}
        aria-hidden="true"
        className="organizer-mt-0.5 organizer-shrink-0 organizer-text-text-secondary"
      />
      <div className="organizer-flex-1">
        <div className="organizer-text-sm organizer-font-medium">
          {phase.daysLeft === 1
            ? t("trialEndsInOne")
            : t("trialEndsInOther", { count: phase.daysLeft })}
        </div>
        <div className="organizer-mt-0.5 organizer-text-xs organizer-text-text-secondary">
          {t("trialEndingBody")}
        </div>
        <button
          type="button"
          onClick={() => onOpen("paywall", { reason: "upgrade_click" })}
          className="organizer-mt-2 organizer-text-xs organizer-font-semibold organizer-text-[var(--color-primary)] hover:organizer-underline">
          {t("seePlans")}
        </button>
      </div>
      <button
        type="button"
        onClick={dismiss}
        aria-label={t("dismiss")}
        className="organizer-rounded-full organizer-p-1 organizer-text-text-secondary hover:organizer-bg-bg-surface hover:organizer-text-text-primary">
        <X size={14} />
      </button>
    </div>
  )
}

/**
 * Shows one toast and tracks `trial_ended` when a trial expires without a
 * paid upgrade. A stored flag makes sure it never repeats for that trial.
 */
export const TrialEndedNotifier: React.FC = () => {
  const { userAccess, isLoading } = useSubscription()
  const { t } = useI18n()
  const now = useNow(5 * 60 * 1000)

  const trialId = userAccess?.trial_used_at ?? null
  const phase = getTrialPhase(userAccess, now)
  const shouldNotify =
    !isLoading &&
    !!trialId &&
    phase.phase === "ended" &&
    now.getTime() - phase.endsAt.getTime() < ENDED_NOTICE_WINDOW_MS

  useEffect(() => {
    if (!shouldNotify || !trialId) return
    let cancelled = false
    chrome.storage.local.get([ENDED_NOTIFIED_KEY], (result) => {
      if (cancelled) return
      const notified: string[] = Array.isArray(result?.[ENDED_NOTIFIED_KEY])
        ? result[ENDED_NOTIFIED_KEY]
        : []
      if (notified.includes(trialId)) return
      chrome.storage.local.set({
        [ENDED_NOTIFIED_KEY]: [...notified, trialId].slice(-5)
      })
      track("trial_ended")
      toast(t("trialEndedToast"), { duration: 8000 })
    })
    return () => {
      cancelled = true
    }
  }, [shouldNotify, trialId, t])

  return null
}
