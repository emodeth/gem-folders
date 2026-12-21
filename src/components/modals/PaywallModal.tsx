import { Check, Sparkles, X } from "lucide-react"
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
  PRO_UPCOMING_FEATURES,
  type ProFeatureId
} from "../../lib/featureFlags"
import { useI18n, type TranslationKey } from "../../lib/i18n"
import { selectPaywallHeadline, TRIAL_DAYS } from "../../lib/paywall"
import { usePaywallTracking } from "../../lib/usePaywallTracking"
import {
  buildCheckoutUrl,
  SUBSCRIPTION_PLANS,
  type SubscriptionPlan
} from "../../types/subscription"

type PlanId = "lifetime" | "monthly"

const FEATURE_LABELS: Record<ProFeatureId, TranslationKey> = {
  prompt_library: "featurePromptLibrary",
  export: "featureExport",
  bulk_actions: "featureBulkActions",
  gems_organization: "featureGemsOrganization"
}

const CORE_BENEFITS: TranslationKey[] = [
  "benefitUnlimitedFolders",
  "benefitUnlimitedBookmarks",
  "benefitSync"
]

const formatPrice = (plan: SubscriptionPlan) => `$${plan.price.toFixed(2)}`

const findPlan = (id: PlanId) =>
  SUBSCRIPTION_PLANS.find((plan) => plan.id === id) as SubscriptionPlan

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
  usePaywallTracking("paywall", data?.reason)

  const headline = selectPaywallHeadline(data?.reason, {
    totalFolderCount,
    bookmarkCount
  })
  const chatCount = useMemo(() => countChatsInFolders(folders), [folders])

  const primaryPlan = findPlan(PAYWALL_PRIMARY_PLAN)
  const otherPlan = findPlan(
    PAYWALL_PRIMARY_PLAN === "lifetime" ? "monthly" : "lifetime"
  )

  // Anonymous users can't start a trial yet: they sign in first and come back.
  const cameForTrial = toPaywallReason(data?.reason) === "trial_offer"
  const showTrialCta =
    !isPro &&
    (!user || trialAvailable || (cameForTrial && isSubscriptionLoading))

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

  const planSubtitle = (plan: SubscriptionPlan) =>
    plan.id === "lifetime" ? t("lifetimeSubtitle") : t("monthlySubtitle")

  const otherPlanLabel =
    otherPlan.id === "lifetime"
      ? t("otherPlanLifetime", { price: formatPrice(otherPlan) })
      : t("otherPlanMonthly", { price: formatPrice(otherPlan) })

  const plural = (n: number, one: TranslationKey, other: TranslationKey) =>
    t(n === 1 ? one : other, { count: n })

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="gemfolders-paywall-title"
      className="organizer-relative organizer-max-h-[calc(100vh-32px)] organizer-w-[460px] organizer-max-w-[calc(100vw-32px)] organizer-overflow-y-auto organizer-rounded-md organizer-border organizer-border-border-default organizer-bg-bg-surface organizer-text-text-primary organizer-shadow-2xl">
      <div className="organizer-flex organizer-items-center organizer-justify-between organizer-p-4 organizer-pb-2">
        <div className="organizer-flex organizer-items-center organizer-gap-2">
          <span className="organizer-text-sm organizer-font-semibold organizer-text-text-secondary">
            {t("paywallTitle")}
          </span>
          {ACTIVE_DISCOUNT_CODE && (
            <span className="organizer-rounded-full organizer-bg-[var(--color-primary)] organizer-px-2 organizer-py-0.5 organizer-text-[11px] organizer-font-semibold organizer-text-white">
              {t("launchOffer")}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={t("close")}
          className="organizer-rounded-full organizer-p-1 organizer-transition-colors hover:organizer-bg-bg-surface-hover">
          <X size={20} className="organizer-text-text-secondary" />
        </button>
      </div>

      <div className="organizer-mb-5 organizer-px-6 organizer-text-center">
        <h1
          id="gemfolders-paywall-title"
          className="organizer-text-balance organizer-text-xl organizer-font-bold">
          {t(headline.key, headline.vars)}
        </h1>
        {totalFolderCount > 0 && (
          <p className="organizer-mt-1 organizer-text-sm organizer-text-text-secondary">
            {t("paywallProgress", {
              folders: plural(totalFolderCount, "countFolderOne", "countFolderOther"),
              chats: plural(chatCount, "countChatOne", "countChatOther")
            })}
          </p>
        )}
      </div>

      <div className="organizer-space-y-3 organizer-px-6">
        {showTrialCta && (
          <>
            <button
              type="button"
              onClick={handleStartTrial}
              disabled={isStartingTrial || (!!user && isSubscriptionLoading)}
              className="organizer-flex organizer-min-h-11 organizer-w-full organizer-items-center organizer-justify-center organizer-gap-2 organizer-rounded-lg organizer-bg-primary organizer-px-4 organizer-py-3 organizer-text-sm organizer-font-semibold organizer-text-white organizer-transition-colors hover:organizer-bg-primary-hover disabled:organizer-cursor-not-allowed disabled:organizer-opacity-60">
              <Sparkles size={16} aria-hidden="true" />
              {isStartingTrial
                ? t("startingTrial")
                : t("tryProFree", { days: TRIAL_DAYS })}
            </button>
            <p className="organizer-text-center organizer-text-xs organizer-text-text-secondary">
              {t("trialNoCard")}
            </p>
            <div className="organizer-pt-1 organizer-text-center organizer-text-xs organizer-font-semibold organizer-uppercase organizer-tracking-wider organizer-text-text-tertiary">
              {t("orGetProNow")}
            </div>
          </>
        )}

        <button
          type="button"
          onClick={() => openCheckout(primaryPlan)}
          className="organizer-flex organizer-w-full organizer-flex-col organizer-items-center organizer-justify-center organizer-rounded-xl organizer-border-2 organizer-border-[var(--color-primary)] organizer-bg-bg-surface organizer-p-4 organizer-transition-colors hover:organizer-bg-bg-surface-hover">
          <div className="organizer-mb-1 organizer-text-xs organizer-font-bold organizer-uppercase organizer-tracking-wider organizer-text-text-secondary">
            {primaryPlan.id === "lifetime" ? t("planLifetime") : t("planMonthly")}
          </div>
          <div className="organizer-flex organizer-items-baseline organizer-gap-1">
            <span className="organizer-text-2xl organizer-font-bold">
              {formatPrice(primaryPlan)}
            </span>
            {primaryPlan.id === "monthly" && (
              <span className="organizer-text-sm organizer-text-text-secondary">
                {t("perMonth")}
              </span>
            )}
          </div>
          <div className="organizer-text-xs organizer-text-text-secondary">
            {planSubtitle(primaryPlan)}
          </div>
        </button>

        <div className="organizer-text-center organizer-text-xs organizer-text-text-secondary">
          <span>{t("otherOptions")}: </span>
          <button
            type="button"
            onClick={() => openCheckout(otherPlan)}
            className="organizer-underline organizer-underline-offset-2 hover:organizer-text-text-primary">
            {otherPlanLabel}
          </button>
        </div>

        <p className="organizer-text-center organizer-text-xs organizer-text-text-tertiary">
          {t("pricesExcludeTax")}
        </p>
      </div>

      <div className="organizer-p-6 organizer-pb-7">
        <div className="organizer-mb-2 organizer-text-sm organizer-font-bold organizer-text-[var(--color-primary)]">
          {t("whatYouGet")}
        </div>
        <ul className="organizer-mb-5 organizer-space-y-1.5">
          {CORE_BENEFITS.map((key) => (
            <li
              key={key}
              className="organizer-flex organizer-items-center organizer-gap-2 organizer-text-sm">
              <Check
                size={14}
                aria-hidden="true"
                className="organizer-shrink-0 organizer-text-[var(--color-primary)]"
              />
              {t(key)}
            </li>
          ))}
          {PRO_UPCOMING_FEATURES.map((feature) => (
            <li
              key={feature.id}
              className="organizer-flex organizer-items-center organizer-gap-2 organizer-text-sm">
              <Check
                size={14}
                aria-hidden="true"
                className="organizer-shrink-0 organizer-text-[var(--color-primary)]"
              />
              <span>{t(FEATURE_LABELS[feature.id])}</span>
              <span
                className={`organizer-rounded-full organizer-px-1.5 organizer-py-0.5 organizer-text-[10px] organizer-font-semibold ${
                  feature.status === "new"
                    ? "organizer-bg-[var(--color-primary)] organizer-text-white"
                    : "organizer-bg-bg-surface-hover organizer-text-text-secondary"
                }`}>
                {feature.status === "new" ? t("badgeNew") : t("badgeComingSoon")}
              </span>
            </li>
          ))}
        </ul>

        <div className="organizer-text-sm organizer-font-bold organizer-text-[var(--color-primary)]">
          {t("supportIndie")}
        </div>
        <div className="organizer-text-xs organizer-leading-relaxed organizer-text-text-secondary">
          {t("supportIndieHelp")}
        </div>
      </div>
    </div>
  )
}

export default PaywallModal
