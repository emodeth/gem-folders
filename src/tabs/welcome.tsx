import { Check, PanelRight } from "lucide-react"
import React, { useEffect, useMemo, useRef, useState } from "react"

import WelcomePreview, { type PreviewFeature } from "~components/WelcomePreview"
import { track } from "~lib/analytics"
import { usePageI18n, type TranslationKey } from "~lib/i18n"
import { TRIAL_DAYS } from "~lib/paywall"
import { FREE_TIER_LIMITS, NOT_LOGGED_IN_LIMITS } from "~lib/tierLimits"
import { requestTrial } from "~lib/trialIntent"
import { SUBSCRIPTION_PLANS } from "~types/subscription"

import "../style.css"
import "./welcome.css"

const GEMINI_URL = "https://gemini.google.com/app"
const WEBSITE_URL = "https://www.gemfolders.com"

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

const priceOf = (id: string) =>
  `$${(SUBSCRIPTION_PLANS.find((plan) => plan.id === id)?.price ?? 0).toFixed(2)}`

const FEATURES: { id: PreviewFeature; title: TranslationKey; body: TranslationKey }[] = [
  { id: "folders", title: "welcomeStep1Title", body: "welcomeStep1Body" },
  { id: "add", title: "welcomeStep2Title", body: "welcomeStep2Body" },
  { id: "bookmarks", title: "welcomeStep3Title", body: "welcomeStep3Body" },
  { id: "prompts", title: "welcomeStep4Title", body: "welcomeStep4Body" }
]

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
// Both steps fill the same two button slots, so the buttons never move.
const BUTTON = `organizer-inline-flex organizer-h-12 organizer-w-full organizer-cursor-pointer organizer-items-center organizer-justify-center organizer-rounded-xl organizer-px-4 organizer-text-center organizer-text-[15px] organizer-font-semibold organizer-leading-tight organizer-no-underline organizer-transition-colors sm:organizer-w-[340px] ${FOCUS}`
const PRIMARY_BUTTON = `${BUTTON} organizer-bg-primary organizer-text-white hover:organizer-bg-primary-hover`
const SECONDARY_BUTTON = `${BUTTON} organizer-border organizer-border-border-default organizer-bg-bg-card organizer-text-text-primary hover:organizer-bg-bg-surface-hover`
const PLAN = "organizer-flex organizer-flex-1 organizer-flex-col organizer-justify-center organizer-gap-7 organizer-p-8 lg:organizer-px-14"

const Benefit: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <li className="organizer-flex organizer-items-start organizer-gap-3 organizer-text-[15px] organizer-leading-6 organizer-text-text-primary">
    <Check
      size={18}
      strokeWidth={2.5}
      aria-hidden="true"
      className="organizer-mt-[3px] organizer-shrink-0 organizer-text-primary"
    />
    <span>{children}</span>
  </li>
)

const Welcome = () => {
  const { language, t } = usePageI18n()
  const iconUrl = useMemo(getIconUrl, [])
  const [step, setStep] = useState<"tour" | "plan">("tour")
  const [feature, setFeature] = useState<PreviewFeature>("folders")
  const theme = usePageTheme()
  const headingRef = useRef<HTMLHeadingElement>(null)
  const isFirstRender = useRef(true)

  useEffect(() => {
    track("welcome_page_viewed")
  }, [])

  useEffect(() => {
    document.documentElement.lang = language
    document.title = t("welcomeTitle")
  }, [language, t])

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false
      return
    }
    globalThis.scrollTo(0, 0)
    headingRef.current?.focus()
  }, [step])

  const startTrial = async () => {
    try {
      await requestTrial()
    } finally {
      globalThis.location.href = GEMINI_URL
    }
  }

  const steps = [
    { id: "tour", label: t("welcomeTourStep") },
    { id: "plan", label: t("choosePlan") }
  ] as const

  return (
    <main
      data-theme={theme}
      className="welcome-page organizer-flex organizer-min-h-screen organizer-w-full organizer-flex-col organizer-items-center organizer-px-4 organizer-py-5 organizer-font-sans organizer-text-text-primary lg:organizer-justify-center lg:organizer-px-10">
      <div aria-hidden="true" className="welcome-background" />

      <div className="organizer-relative organizer-flex organizer-w-full organizer-max-w-[1240px] organizer-flex-col organizer-items-center">
        <nav aria-label={t("welcomeTitle")} className="organizer-flex organizer-h-9 organizer-w-full organizer-items-center organizer-justify-center">
          {iconUrl && (
            <img
              src={iconUrl}
              alt=""
              width={36}
              height={36}
              className="organizer-absolute organizer-left-0 organizer-top-0 organizer-hidden organizer-h-9 organizer-w-9 md:organizer-block"
            />
          )}
          <ol className="organizer-flex organizer-items-center organizer-gap-3 organizer-text-[13px] organizer-font-semibold">
            {steps.map((item, index) => {
              const current = item.id === step
              return (
                <li key={item.id} className="organizer-flex organizer-items-center organizer-gap-3">
                  {index > 0 && (
                    <span aria-hidden="true" className="organizer-h-px organizer-w-8 organizer-bg-[var(--welcome-text)] organizer-opacity-40" />
                  )}
                  <button
                    type="button"
                    aria-current={current ? "step" : undefined}
                    onClick={() => setStep(item.id)}
                    className={`organizer-flex organizer-items-center organizer-gap-2 organizer-rounded-full ${FOCUS} ${
                      current ? "organizer-text-text-primary" : "organizer-text-[var(--welcome-text)]"
                    }`}>
                    <span
                      aria-hidden="true"
                      className={`organizer-flex organizer-h-6 organizer-w-6 organizer-items-center organizer-justify-center organizer-rounded-full organizer-border organizer-text-xs ${
                        current
                          ? "organizer-border-primary organizer-bg-primary organizer-text-white"
                          : "organizer-border-current"
                      }`}>
                      {index + 1}
                    </span>
                    {item.label}
                  </button>
                </li>
              )
            })}
          </ol>
        </nav>

        <header className="organizer-mt-3 organizer-flex organizer-min-h-[126px] organizer-w-full organizer-flex-col organizer-items-center organizer-gap-1 organizer-text-center lg:organizer-h-[68px] lg:organizer-min-h-0">
          <h1
            ref={headingRef}
            tabIndex={-1}
            className="organizer-text-balance organizer-text-[28px] organizer-font-bold organizer-leading-9 organizer-tracking-tight organizer-outline-none">
            {step === "tour" ? t("welcomeTitle") : t("welcomePlanTitle")}
          </h1>
          <p className="organizer-text-pretty organizer-text-[15px] organizer-leading-6 organizer-text-[var(--welcome-text)]">
            {step === "tour" ? t("welcomeSubtitle") : t("welcomePlanSubtitle")}
          </p>
        </header>

        <section
          data-welcome-frame
          className="organizer-mt-4 organizer-w-full organizer-overflow-hidden organizer-rounded-2xl organizer-border organizer-border-border-default organizer-bg-bg-card organizer-shadow-2xl lg:organizer-h-[var(--welcome-frame-height)]">
          {step === "tour" ? (
            <div className="organizer-flex organizer-h-full organizer-flex-col lg:organizer-flex-row">
              <div className="organizer-flex organizer-shrink-0 organizer-flex-col organizer-gap-1 organizer-p-2 lg:organizer-w-[298px]">
                {FEATURES.map(({ id, title, body }) => {
                  const active = id === feature
                  return (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setFeature(id)}
                      className={`organizer-relative organizer-flex organizer-flex-1 organizer-flex-col organizer-justify-center organizer-gap-0.5 organizer-rounded-xl organizer-px-4 organizer-py-2 organizer-text-left organizer-transition-colors ${FOCUS} ${
                        active ? "organizer-bg-bg-hover" : "hover:organizer-bg-bg-input"
                      }`}>
                      {active && (
                        <span aria-hidden="true" className="organizer-absolute organizer-inset-y-4 organizer-left-0 organizer-w-1 organizer-rounded-full organizer-bg-primary" />
                      )}
                      <span className="organizer-text-[15px] organizer-font-semibold organizer-leading-6">
                        {t(title)}
                      </span>
                      <span className="organizer-text-[13px] organizer-leading-[18px] organizer-text-[var(--welcome-text)]">
                        {t(body)}
                      </span>
                    </button>
                  )
                })}
              </div>
              <div className="organizer-relative organizer-h-[var(--welcome-frame-height)] organizer-min-w-0 organizer-shrink-0 organizer-overflow-hidden lg:organizer-flex-1 organizer-border-t organizer-border-border-default lg:organizer-h-full lg:organizer-border-l lg:organizer-border-t-0">
                <WelcomePreview feature={feature} language={language} />
              </div>
            </div>
          ) : (
            <div className="organizer-flex organizer-h-full organizer-flex-col md:organizer-flex-row">
              <div className={PLAN}>
                <div>
                  <h2 className="organizer-text-lg organizer-font-semibold">{t("free")}</h2>
                  <p className="organizer-mt-1 organizer-text-4xl organizer-font-bold organizer-tabular-nums">$0</p>
                  <p className="organizer-mt-1 organizer-text-sm organizer-text-[var(--welcome-text)]">
                    {t("welcomeTrialLater")}
                  </p>
                </div>
                <ul className="organizer-flex organizer-flex-col organizer-gap-3 md:organizer-min-h-[156px]">
                  <Benefit>
                    {t("welcomeFreeLimits", {
                      folders: NOT_LOGGED_IN_LIMITS.maxFolders,
                      bookmarks: NOT_LOGGED_IN_LIMITS.maxBookmarks
                    })}
                  </Benefit>
                  <Benefit>
                    {t("welcomeFreeSignIn", {
                      folders: FREE_TIER_LIMITS.maxFolders,
                      bookmarks: FREE_TIER_LIMITS.maxBookmarks
                    })}
                  </Benefit>
                  <Benefit>{t("welcomeFreePrompts", { count: FREE_TIER_LIMITS.maxPrompts })}</Benefit>
                </ul>
              </div>

              <div
                className={`${PLAN} organizer-border-t organizer-border-border-default md:organizer-border-l md:organizer-border-t-0`}
                style={{ background: "color-mix(in srgb, var(--color-primary) 9%, transparent)" }}>
                <div>
                  <h2 className="organizer-text-lg organizer-font-semibold">{t("paywallTitle")}</h2>
                  <p className="organizer-mt-1 organizer-text-4xl organizer-font-bold organizer-tabular-nums">
                    {priceOf("lifetime")}
                  </p>
                  <p className="organizer-mt-1 organizer-text-sm organizer-text-[var(--welcome-text)]">
                    {t("welcomeProPrice", { price: priceOf("monthly") })}
                  </p>
                </div>
                <ul className="organizer-flex organizer-flex-col organizer-gap-3 md:organizer-min-h-[156px]">
                  <Benefit>{t("benefitUnlimitedFolders")}</Benefit>
                  <Benefit>{t("benefitUnlimitedBookmarks")}</Benefit>
                  <Benefit>{t("welcomeProPrompts")}</Benefit>
                  <Benefit>{t("featureBulkActions")}</Benefit>
                </ul>
              </div>
            </div>
          )}
        </section>

        <footer className="organizer-mt-5 organizer-flex organizer-w-full organizer-flex-col organizer-items-center">
          <div className="organizer-flex organizer-w-full organizer-flex-col-reverse organizer-items-center organizer-justify-center organizer-gap-3 sm:organizer-flex-row">
            {step === "tour" ? (
              <>
                <a key="demo" href={WEBSITE_URL} target="_blank" rel="noopener noreferrer" className={SECONDARY_BUTTON}>
                  {t("welcomeVisitWebsite")}
                </a>
                <button key="continue" type="button" data-welcome-primary className={PRIMARY_BUTTON} onClick={() => setStep("plan")}>
                  {t("welcomeContinue")}
                </button>
              </>
            ) : (
              <>
                <a key="free" href={GEMINI_URL} className={SECONDARY_BUTTON}>
                  {t("welcomeContinueFree")}
                </a>
                <button key="trial" type="button" data-welcome-primary className={PRIMARY_BUTTON} onClick={() => void startTrial()}>
                  {t("startFreeTrial", { days: TRIAL_DAYS })}
                </button>
              </>
            )}
          </div>
          <div className="organizer-mt-3 organizer-flex organizer-min-h-9 organizer-items-center organizer-justify-center organizer-gap-3 organizer-text-sm organizer-text-[var(--welcome-text)]">
            {step === "tour" ? (
              <>
                <span
                  aria-hidden="true"
                  className="organizer-flex organizer-h-9 organizer-w-9 organizer-shrink-0 organizer-items-center organizer-justify-center organizer-rounded-full organizer-border-2 organizer-border-primary organizer-text-text-primary">
                  <PanelRight size={16} />
                </span>
                {t("welcomeWhereToFind")}
              </>
            ) : (
              <>
                <span>{t("trialNoCharge")}</span>
                <button
                  type="button"
                  className={`organizer-cursor-pointer organizer-rounded organizer-font-semibold organizer-text-text-primary organizer-underline organizer-underline-offset-4 ${FOCUS}`}
                  onClick={() => setStep("tour")}>
                  {t("welcomeBack")}
                </button>
              </>
            )}
          </div>
        </footer>
      </div>
    </main>
  )
}

export default Welcome
