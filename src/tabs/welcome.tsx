import React, { useEffect, useMemo, useRef, useState } from "react"

import {
  buyPlanLabel,
  findPlan,
  PlanOptions,
  ProBenefits,
  type PlanId
} from "~components/modals/PlanOptions"
import { highlightPro } from "~components/modals/paywallUi"
import { track } from "~lib/analytics"
import {
  ACTIVE_DISCOUNT_CODE,
  PAYWALL_PRIMARY_PLAN,
  PRO_UPCOMING_FEATURES
} from "~lib/featureFlags"
import { usePageI18n, type TranslationKey } from "~lib/i18n"
import { TRIAL_DAYS } from "~lib/paywall"
import { requestTrial } from "~lib/trialIntent"
import { buildCheckoutUrl } from "~types/subscription"

import "../style.css"
import "./welcome.css"

const GEMINI_URL = "https://gemini.google.com/app"

// Use the icon Plasmo already ships for the manifest instead of bundling
// another copy of the image into this page.
const getIconUrl = (): string | undefined => {
  try {
    const icons = chrome.runtime.getManifest().icons as
      | Record<string, string>
      | undefined
    const path = icons?.["128"] || icons?.["64"] || icons?.["48"]
    return path ? chrome.runtime.getURL(path) : undefined
  } catch {
    return undefined
  }
}

// Solid versions of the icons the sidebar tabs use.
const FEATURES: { title: TranslationKey; body: TranslationKey; icon: React.ReactNode }[] = [
  {
    title: "folders",
    body: "welcomeFoldersBody",
    icon: (
      <path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z" />
    )
  },
  {
    title: "bookmarks",
    body: "welcomeBookmarksBody",
    icon: <path d="M17 3a2 2 0 0 1 2 2v16l-7-4-7 4V5a2 2 0 0 1 2-2z" />
  },
  {
    title: "prompts",
    body: "welcomePromptsBody",
    icon: (
      <>
        <rect width="18" height="18" x="3" y="3" rx="3" />
        <path d="m9.5 14.5 5-5" stroke="var(--welcome-page)" />
      </>
    )
  }
]

const AVAILABLE_FEATURES = PRO_UPCOMING_FEATURES.filter(
  (feature) => feature.status === "new"
)

const DARK_QUERY = "(prefers-color-scheme: dark)"

const usePageTheme = () => {
  const [dark, setDark] = useState(() => globalThis.matchMedia(DARK_QUERY).matches)
  useEffect(() => {
    const query = globalThis.matchMedia(DARK_QUERY)
    const update = () => setDark(query.matches)
    query.addEventListener("change", update)
    return () => query.removeEventListener("change", update)
  }, [])
  return dark ? "dark" : "light"
}

const FOCUS =
  "focus-visible:organizer-outline focus-visible:organizer-outline-2 focus-visible:organizer-outline-offset-2 focus-visible:organizer-outline-primary"

const Welcome = () => {
  const { language, t } = usePageI18n()
  const iconUrl = useMemo(getIconUrl, [])
  const theme = usePageTheme()
  const [step, setStep] = useState<"intro" | "plan">("intro")
  const [planId, setPlanId] = useState<PlanId>(PAYWALL_PRIMARY_PLAN)
  const headingRef = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    track("welcome_page_viewed")
  }, [])

  useEffect(() => {
    document.documentElement.lang = language
    document.title = t("welcomeTitle")
  }, [language, t])

  useEffect(() => {
    if (step === "plan") headingRef.current?.focus()
  }, [step])

  const startTrial = async () => {
    try {
      await requestTrial()
    } finally {
      globalThis.location.href = GEMINI_URL
    }
  }

  const buy = () => {
    track("plan_clicked", { plan: planId })
    globalThis.open(
      buildCheckoutUrl(findPlan(planId).checkoutUrl, null, ACTIVE_DISCOUNT_CODE),
      "_blank"
    )
  }

  return (
    <main
      data-theme={theme}
      className="welcome-page organizer-flex organizer-min-h-screen organizer-w-full organizer-flex-col organizer-items-center organizer-justify-center organizer-px-4 organizer-py-6 organizer-text-text-primary">
      {step === "intro" ? (
        <div className="organizer-flex organizer-flex-col organizer-items-center organizer-gap-9 organizer-text-center">
          <header className="organizer-flex organizer-flex-col organizer-items-center organizer-gap-3.5">
            {iconUrl && <img src={iconUrl} alt="" width={64} height={64} />}
            <h1 className="organizer-text-balance organizer-text-4xl organizer-font-bold organizer-tracking-tight">
              {t("welcomeTitle")}
            </h1>
            <p className="organizer-max-w-[480px] organizer-text-[17px] organizer-leading-[26px] organizer-text-[var(--welcome-text)]">
              {t("welcomeSubtitle")}
            </p>
          </header>

          <ul className="organizer-flex organizer-flex-col organizer-justify-center organizer-gap-6 sm:organizer-flex-row">
            {FEATURES.map(({ title, body, icon }) => (
              <li
                key={title}
                className="organizer-flex organizer-w-[208px] organizer-flex-col organizer-items-center organizer-gap-1">
                <svg
                  aria-hidden="true"
                  width={32}
                  height={32}
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  strokeWidth={2}
                  strokeLinecap="round"
                  className="organizer-mb-1 organizer-text-primary">
                  {icon}
                </svg>
                <span className="organizer-text-base organizer-font-semibold">
                  {t(title)}
                </span>
                <span className="organizer-text-pretty organizer-text-sm organizer-text-[var(--welcome-text)]">
                  {t(body)}
                </span>
              </li>
            ))}
          </ul>

          <button
            type="button"
            data-welcome-primary
            onClick={() => setStep("plan")}
            className={`organizer-min-h-[52px] organizer-rounded-full organizer-bg-primary organizer-px-8 organizer-text-base organizer-font-semibold organizer-text-white organizer-transition-colors hover:organizer-bg-primary-hover ${FOCUS}`}>
            {t("welcomeContinue")}
          </button>
        </div>
      ) : (
        <div className="organizer-flex organizer-w-full organizer-flex-col organizer-items-center organizer-gap-2">
          <section
            aria-labelledby="welcome-plan-title"
            data-welcome-card
            className="organizer-w-full organizer-max-w-[440px] organizer-rounded-2xl organizer-border organizer-border-border-default organizer-bg-bg-background organizer-p-6 organizer-shadow-xl">
            <h1
              id="welcome-plan-title"
              ref={headingRef}
              tabIndex={-1}
              className="organizer-mb-5 organizer-text-balance organizer-text-center organizer-text-xl organizer-font-bold organizer-tracking-tight organizer-outline-none">
              {highlightPro(t("paywallHeadlineTrial", { days: TRIAL_DAYS }))}
            </h1>
            <PlanOptions t={t} value={planId} onChange={setPlanId} />
            <div className="organizer-mb-[18px] organizer-mt-4 organizer-flex organizer-flex-col organizer-gap-2.5">
              <button
                type="button"
                data-welcome-primary
                onClick={() => void startTrial()}
                className={`organizer-min-h-[46px] organizer-rounded-xl organizer-bg-primary organizer-px-4 organizer-text-[15px] organizer-font-semibold organizer-text-white organizer-transition-colors hover:organizer-bg-primary-hover ${FOCUS}`}>
                {t("startFreeTrial", { days: TRIAL_DAYS })}
              </button>
              <button
                type="button"
                data-welcome-buy
                onClick={buy}
                className={`organizer-min-h-11 organizer-rounded-xl organizer-border organizer-border-border-default organizer-bg-transparent organizer-px-4 organizer-text-sm organizer-font-semibold organizer-transition-colors hover:organizer-bg-bg-surface-hover ${FOCUS}`}>
                {buyPlanLabel(t, planId)}
              </button>
              <p className="organizer-text-center organizer-text-xs organizer-text-text-secondary">
                {t("trialNoCharge")}
              </p>
            </div>
            <ProBenefits t={t} features={AVAILABLE_FEATURES} />
            <p className="organizer-mt-4 organizer-text-center organizer-text-[11px] organizer-text-text-secondary">
              {t("pricesExcludeTax")}
            </p>
          </section>
          <a
            href={GEMINI_URL}
            data-welcome-free
            className={`organizer-flex organizer-min-h-11 organizer-items-center organizer-rounded-full organizer-px-4 organizer-text-sm organizer-font-semibold organizer-text-[var(--welcome-text)] organizer-underline organizer-underline-offset-4 hover:organizer-text-text-primary ${FOCUS}`}>
            {t("welcomeContinueFree")}
          </a>
        </div>
      )}
    </main>
  )
}

export default Welcome
