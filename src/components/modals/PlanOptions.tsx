import React from "react"

import type { ProFeatureId } from "../../lib/featureFlags"
import { useI18n, type TranslationKey } from "../../lib/i18n"
import {
  SUBSCRIPTION_PLANS,
  type SubscriptionPlan
} from "../../types/subscription"
import { CheckDot, primaryTint } from "./paywallUi"

type Translate = ReturnType<typeof useI18n>["t"]

export type PlanId = "lifetime" | "monthly"

export const findPlan = (id: PlanId) =>
  SUBSCRIPTION_PLANS.find((plan) => plan.id === id) as SubscriptionPlan

const formatPrice = (plan: SubscriptionPlan) => `$${plan.price.toFixed(2)}`

export const buyPlanLabel = (t: Translate, id: PlanId) =>
  t(id === "lifetime" ? "buyLifetimeFor" : "subscribeMonthlyFor", {
    price: formatPrice(findPlan(id))
  })

const OPTIONS: { id: PlanId; name: TranslationKey; subtitle: TranslationKey }[] = [
  { id: "lifetime", name: "planLifetime", subtitle: "lifetimeSubtitle" },
  { id: "monthly", name: "planMonthly", subtitle: "monthlySubtitle" }
]

/** Lifetime / Monthly choice, shared by the paywall and the welcome page. */
export const PlanOptions: React.FC<{
  t: Translate
  value: PlanId
  onChange: (id: PlanId) => void
}> = ({ t, value, onChange }) => (
  <div
    role="radiogroup"
    aria-label={t("choosePlan")}
    className="organizer-flex organizer-flex-col organizer-gap-2.5">
    {OPTIONS.map(({ id, name, subtitle }) => {
      const selected = id === value
      return (
        <label
          key={id}
          style={selected ? { backgroundColor: primaryTint(10) } : undefined}
          className={`organizer-flex organizer-cursor-pointer organizer-items-center organizer-gap-3 organizer-rounded-xl organizer-transition-colors ${
            selected
              ? "organizer-border-2 organizer-border-[var(--color-primary)] organizer-px-[15px] organizer-py-[13px]"
              : "organizer-border organizer-border-border-default organizer-px-4 organizer-py-3.5 hover:organizer-bg-bg-surface-hover"
          }`}>
          <input
            type="radio"
            name="gemfolders-plan"
            value={id}
            checked={selected}
            onChange={() => onChange(id)}
            style={
              selected
                ? {
                    borderColor: "var(--color-primary)",
                    backgroundColor: "var(--color-primary)",
                    boxShadow: "inset 0 0 0 3px var(--bg-background)"
                  }
                : { borderColor: "var(--text-muted)" }
            }
            className="organizer-m-0 organizer-h-[18px] organizer-w-[18px] organizer-shrink-0 organizer-cursor-pointer organizer-appearance-none organizer-rounded-full organizer-border-2 organizer-bg-transparent focus-visible:organizer-outline focus-visible:organizer-outline-2 focus-visible:organizer-outline-offset-2 focus-visible:organizer-outline-[var(--color-primary)]"
          />
          <span className="organizer-flex organizer-flex-1 organizer-flex-col organizer-gap-0.5 organizer-text-left">
            <span className="organizer-flex organizer-items-center organizer-gap-2 organizer-text-[15px] organizer-font-semibold">
              {t(name)}
              {id === "lifetime" && (
                <span className="organizer-rounded-full organizer-bg-[var(--color-primary)] organizer-px-2 organizer-py-[3px] organizer-text-[11px] organizer-font-semibold organizer-leading-none organizer-text-white">
                  {t("bestValue")}
                </span>
              )}
            </span>
            <span className="organizer-text-balance organizer-text-xs organizer-text-text-secondary">
              {t(subtitle)}
            </span>
          </span>
          <span className="organizer-whitespace-nowrap organizer-text-lg organizer-font-bold organizer-tabular-nums">
            {formatPrice(findPlan(id))}
            {id === "monthly" && (
              <span className="organizer-text-xs organizer-font-medium organizer-text-text-secondary">
                {t("perMonth")}
              </span>
            )}
          </span>
        </label>
      )
    })}
  </div>
)

const FEATURE_LABELS: Record<ProFeatureId, TranslationKey> = {
  prompt_library: "featurePromptLibrary",
  export: "featureExport",
  bulk_actions: "featureBulkActions"
}

const CORE_BENEFITS: TranslationKey[] = [
  "benefitUnlimitedFolders",
  "benefitUnlimitedBookmarks",
  "benefitSync"
]

/** What Pro includes, shared by the paywall and the welcome page. */
export const ProBenefits: React.FC<{
  t: Translate
  features: readonly { id: ProFeatureId; status: string }[]
}> = ({ t, features }) => (
  <ul className="organizer-flex organizer-flex-col organizer-gap-2.5 organizer-border-t organizer-border-border-default organizer-pt-4">
    {CORE_BENEFITS.map((key) => (
      <li
        key={key}
        className="organizer-flex organizer-items-center organizer-gap-2 organizer-text-[13px]">
        <CheckDot />
        {t(key)}
      </li>
    ))}
    {features.map((feature) => (
      <li
        key={feature.id}
        className="organizer-flex organizer-items-center organizer-gap-2 organizer-text-[13px]">
        <CheckDot />
        <span className="organizer-min-w-0 organizer-flex-1 organizer-truncate">
          {t(FEATURE_LABELS[feature.id])}
        </span>
        {feature.status === "new" ? (
          <span className="organizer-rounded-full organizer-bg-[var(--color-primary)] organizer-px-1.5 organizer-py-[3px] organizer-text-[10px] organizer-font-semibold organizer-leading-none organizer-text-white">
            {t("badgeNew")}
          </span>
        ) : (
          <span className="organizer-whitespace-nowrap organizer-rounded-full organizer-bg-bg-surface-hover organizer-px-1.5 organizer-py-[3px] organizer-text-[10px] organizer-font-semibold organizer-leading-none organizer-text-text-secondary">
            {t("badgeComingSoon")}
          </span>
        )}
      </li>
    ))}
  </ul>
)
