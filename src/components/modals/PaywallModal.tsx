import { X } from "lucide-react"
import React, { useMemo, useState } from "react"
import toast from "react-hot-toast"

import { useAuth } from "../../context/AuthContext"
import { useFolder } from "../../context/FolderContext"
import { useModal } from "../../context/ModalContext"
import { useSubscription } from "../../context/SubscriptionContext"
import { useTierLimits } from "../../context/TierLimitsContext"
import { track } from "../../lib/analytics"
import { toPaywallReason } from "../../lib/analyticsSchema"
import { countChatsInFolders } from "../../lib/analyticsUsage"
import {
  ACTIVE_DISCOUNT_CODE,
  PAYWALL_PRIMARY_PLAN,
  PRO_UPCOMING_FEATURES
} from "../../lib/featureFlags"
import { useI18n, type TranslationKey } from "../../lib/i18n"
import { selectPaywallHeadline, TRIAL_DAYS } from "../../lib/paywall"
import { usePaywallTracking } from "../../lib/usePaywallTracking"
import { highlightPro } from "./paywallUi"
import {
  buyPlanLabel,
  findPlan,
  PlanOptions,
  ProBenefits,
  type PlanId
} from "./PlanOptions"
import {
  buildCheckoutUrl,
  type SubscriptionPlan
} from "../../types/subscription"

const LIMIT_REASONS = new Set(["folder_limit", "subfolder_limit", "bookmark_limit"])

const PaywallModal: React.FC = () => {
  const { onClose, onOpen, data } = useModal()
  const { user } = useAuth()
  const { t } = useI18n()
  const { folders } = useFolder()
  const { totalFolderCount, bookmarkCount } = useTierLimits()
  const {
    isPro,
    isLoading: isSubscriptionLoading,
    trialAvailable,
    startTrial
  } = useSubscription()
  const [isStartingTrial, setIsStartingTrial] = useState(false)
  const [selectedPlanId, setSelectedPlanId] = useState<PlanId>(
    PAYWALL_PRIMARY_PLAN
  )
  usePaywallTracking("paywall", data?.reason)

  const reason = toPaywallReason(data?.reason)
  const headline = selectPaywallHeadline(data?.reason, {
    totalFolderCount,
    bookmarkCount
  })
  const chatCount = useMemo(() => countChatsInFolders(folders), [folders])

  const selectedPlan = findPlan(selectedPlanId)

  // Anonymous users can't start a trial yet: they sign in first and come back.
  const cameForTrial = reason === "trial_offer"
  const showTrialCta =
    !isPro &&
    (!user || trialAvailable || (cameForTrial && isSubscriptionLoading))

  const plural = (n: number, one: TranslationKey, other: TranslationKey) =>
    t(n === 1 ? one : other, { count: n })

  let progressLine: string | null = null
  if (reason === "bookmark_limit" && bookmarkCount > 0) {
    progressLine = t("paywallProgressBookmarks", {
      bookmarks: plural(bookmarkCount, "countBookmarkOne", "countBookmarkOther")
    })
  } else if (totalFolderCount > 0) {
    progressLine = t("paywallProgress", {
      folders: plural(totalFolderCount, "countFolderOne", "countFolderOther"),
      chats: plural(chatCount, "countChatOne", "countChatOther")
    })
  }

  const openCheckout = (plan: SubscriptionPlan) => {
    track("plan_clicked", {
      plan: plan.id === "monthly" ? "monthly" : "lifetime"
    })
    window.open(
      buildCheckoutUrl(plan.checkoutUrl, user, ACTIVE_DISCOUNT_CODE),
      "_blank"
    )
    onClose()
  }

  const handleStartTrial = async () => {
    if (!user) {
      onOpen("signInPaywall", {
        reason: data?.reason,
        afterSignIn: "trial_offer"
      })
      return
    }
    setIsStartingTrial(true)
    try {
      const { granted } = await startTrial()
      if (granted) {
        toast.success(t("trialStarted"))
        onClose()
      } else {
        toast(t("trialAlreadyUsed"))
      }
    } catch {
      toast.error(t("trialStartFailed"))
    } finally {
      setIsStartingTrial(false)
    }
  }

  const buyLabel = buyPlanLabel(t, selectedPlanId)
  const continueLabel =
    selectedPlanId === "lifetime"
      ? t("continueWithLifetime")
      : t("continueWithMonthly")

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="gemfolders-paywall-title"
      className="organizer-relative organizer-max-h-[calc(100vh-32px)] organizer-w-[440px] organizer-max-w-[calc(100vw-32px)] organizer-overflow-y-auto organizer-rounded-2xl organizer-border organizer-border-border-default organizer-bg-bg-background organizer-text-text-primary organizer-shadow-2xl">
      <div className="organizer-flex organizer-items-center organizer-justify-between organizer-pb-1 organizer-pl-6 organizer-pr-4 organizer-pt-4">
        <div className="organizer-flex organizer-items-center organizer-gap-2">
          <span className="organizer-text-[15px] organizer-font-semibold">
            {t("paywallTitle")}
          </span>
          {ACTIVE_DISCOUNT_CODE && (
            <span className="organizer-rounded-full organizer-bg-[var(--color-primary)] organizer-px-2 organizer-py-[3px] organizer-text-[11px] organizer-font-semibold organizer-leading-none organizer-text-white">
              {t("launchOffer")}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={t("close")}
          className="organizer-flex organizer-h-10 organizer-w-10 organizer-items-center organizer-justify-center organizer-rounded-full organizer-text-text-secondary organizer-transition-colors hover:organizer-bg-bg-surface-hover hover:organizer-text-text-primary">
          <X size={18} />
        </button>
      </div>

      <div className="organizer-flex organizer-flex-col organizer-gap-1.5 organizer-px-6 organizer-text-center">
        {LIMIT_REASONS.has(reason) && (
          <p className="organizer-text-[13px] organizer-text-text-secondary">
            {t("freeLimitReached")}
          </p>
        )}
        <h1
          id="gemfolders-paywall-title"
          className="organizer-text-balance organizer-text-xl organizer-font-bold organizer-tracking-tight">
          {highlightPro(t(headline.key, headline.vars))}
        </h1>
        {progressLine && (
          <p className="organizer-text-[13px] organizer-text-text-secondary">
            {progressLine}
          </p>
        )}
      </div>

      <div className="organizer-px-6 organizer-pt-5">
        <PlanOptions
          t={t}
          value={selectedPlanId}
          onChange={setSelectedPlanId}
        />
      </div>

      <div className="organizer-flex organizer-flex-col organizer-gap-2.5 organizer-px-6 organizer-pt-4">
        {showTrialCta ? (
          <>
            <button
              type="button"
              onClick={handleStartTrial}
              disabled={isStartingTrial || (!!user && isSubscriptionLoading)}
              className="organizer-min-h-[46px] organizer-rounded-xl organizer-bg-primary organizer-px-4 organizer-text-[15px] organizer-font-semibold organizer-text-white organizer-transition-colors hover:organizer-bg-primary-hover disabled:organizer-cursor-not-allowed disabled:organizer-opacity-60">
              {isStartingTrial
                ? t("startingTrial")
                : cameForTrial
                  ? t("startMyTrial")
                  : t("startFreeTrial", { days: TRIAL_DAYS })}
            </button>
            <button
              type="button"
              onClick={() => openCheckout(selectedPlan)}
              className="organizer-min-h-11 organizer-rounded-xl organizer-border organizer-border-border-default organizer-bg-transparent organizer-px-4 organizer-text-sm organizer-font-semibold organizer-text-text-primary organizer-transition-colors hover:organizer-bg-bg-surface-hover">
              {buyLabel}
            </button>
            <p className="organizer-text-center organizer-text-xs organizer-text-text-secondary">
              {t("trialNoCharge")}
            </p>
          </>
        ) : (
          <button
            type="button"
            onClick={() => openCheckout(selectedPlan)}
            className="organizer-min-h-[46px] organizer-rounded-xl organizer-bg-primary organizer-px-4 organizer-text-[15px] organizer-font-semibold organizer-text-white organizer-transition-colors hover:organizer-bg-primary-hover">
            {continueLabel}
          </button>
        )}
      </div>

      <div className="organizer-px-6 organizer-pt-5">
        <ProBenefits t={t} features={PRO_UPCOMING_FEATURES} />
      </div>

      <p className="organizer-px-6 organizer-pb-5 organizer-pt-4 organizer-text-center organizer-text-[11px] organizer-text-text-secondary">
        {t("pricesExcludeTax")}
      </p>
    </div>
  )
}

export default PaywallModal
