import {
  Bookmark,
  Check,
  ChevronDown,
  Folder,
  FolderPlus,
  MessageSquareText,
  PanelRight,
  Search,
  SquareSlash
} from "lucide-react"
import React, { useEffect, useMemo, useRef, useState } from "react"

import { track } from "~lib/analytics"
import { usePageI18n, type TranslationKey } from "~lib/i18n"
import { TRIAL_DAYS } from "~lib/paywall"
import { FREE_TIER_LIMITS, NOT_LOGGED_IN_LIMITS } from "~lib/tierLimits"
import { requestTrial } from "~lib/trialIntent"
import { SUBSCRIPTION_PLANS } from "~types/subscription"

import "./welcome.css"

const GEMINI_URL = "https://gemini.google.com/app"
const WEBSITE_URL = "https://www.gemfolders.com"

type T = ReturnType<typeof usePageI18n>["t"]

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

// --- Small pictures of the real UI (decorative) ----------------------------

const ROW =
  "organizer-flex organizer-h-8 organizer-items-center organizer-gap-2 organizer-rounded-md organizer-px-2 organizer-text-[13px] organizer-text-text-primary"
const PANEL =
  "organizer-w-full organizer-max-w-[260px] organizer-rounded-xl organizer-border organizer-border-border-default organizer-bg-bg-card organizer-p-2 organizer-shadow-sm"

const Label: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <span className="organizer-min-w-0 organizer-flex-1 organizer-truncate">{children}</span>
)

const FoldersPicture = ({ t }: { t: T }) => (
  <div className={PANEL}>
    <div className={ROW}>
      <ChevronDown size={14} className="organizer-shrink-0 organizer-text-text-muted" />
      <Folder size={15} fill="#4fc3f7" stroke="#4fc3f7" className="organizer-shrink-0" />
      <Label>{t("welcomeDemoFolderTravel")}</Label>
    </div>
    <div className={`${ROW} organizer-pl-8`}>
      <MessageSquareText size={14} className="organizer-shrink-0 organizer-text-text-muted" />
      <Label>{t("welcomeDemoChatTravel")}</Label>
    </div>
    <div className={ROW}>
      <span className="organizer-w-[14px]" />
      <Folder size={15} fill="#81c784" stroke="#81c784" className="organizer-shrink-0" />
      <Label>{t("welcomeDemoFolderWork")}</Label>
    </div>
  </div>
)

const AddPicture = ({ t }: { t: T }) => (
  <div className="organizer-flex organizer-w-full organizer-max-w-[260px] organizer-flex-col organizer-gap-1.5">
    <div className={`${ROW} organizer-border organizer-border-border-default organizer-bg-bg-card`}>
      <Label>{t("welcomeDemoChatTravel")}</Label>
      <span className="organizer-text-text-muted">⋮</span>
    </div>
    <div className={`${PANEL} organizer-ml-auto !organizer-w-[82%] !organizer-p-1`}>
      <div className={`${ROW} organizer-bg-bg-surface-hover`}>
        <FolderPlus size={14} className="organizer-shrink-0 organizer-text-primary" />
        <Label>{t("addToFolder")}</Label>
      </div>
      <div className={ROW}>
        <Bookmark size={14} className="organizer-shrink-0 organizer-text-text-muted" />
        <Label>{t("bookmark")}</Label>
      </div>
    </div>
  </div>
)

const SearchPicture = ({ t }: { t: T }) => (
  <div className={PANEL}>
    <div className={`${ROW} organizer-mb-1 organizer-bg-bg-surface-hover`}>
      <Search size={14} className="organizer-shrink-0 organizer-text-text-muted" />
      <Label>{t("welcomeDemoSearch")}</Label>
    </div>
    {(["welcomeDemoChatTravel", "welcomeDemoChatHotel"] as const).map((key) => (
      <div key={key} className={ROW}>
        <MessageSquareText size={14} className="organizer-shrink-0 organizer-text-text-muted" />
        <Label>{t(key)}</Label>
        <Bookmark size={14} fill="currentColor" className="organizer-shrink-0 organizer-text-primary" />
      </div>
    ))}
  </div>
)

const PromptsPicture = ({ t }: { t: T }) => (
  <div className="organizer-flex organizer-w-full organizer-max-w-[260px] organizer-flex-col organizer-gap-1.5">
    <div className={`${PANEL} !organizer-p-1`}>
      <div className={`${ROW} organizer-bg-bg-surface-hover`}>
        <SquareSlash size={14} className="organizer-shrink-0 organizer-text-primary" />
        <Label>{t("welcomeDemoPrompt1")}</Label>
      </div>
      <div className={ROW}>
        <SquareSlash size={14} className="organizer-shrink-0 organizer-text-text-muted" />
        <Label>{t("welcomeDemoPrompt2")}</Label>
      </div>
    </div>
    <div className="organizer-flex organizer-h-9 organizer-items-center organizer-rounded-full organizer-border organizer-border-border-default organizer-bg-bg-card organizer-px-4 organizer-text-[13px] organizer-text-text-primary">
      /<span className="organizer-ml-0.5 organizer-h-4 organizer-w-px organizer-bg-primary" />
    </div>
  </div>
)

const TOUR: {
  title: TranslationKey
  body: TranslationKey
  Picture: React.FC<{ t: T }>
}[] = [
  { title: "welcomeStep1Title", body: "welcomeStep1Body", Picture: FoldersPicture },
  { title: "welcomeStep2Title", body: "welcomeStep2Body", Picture: AddPicture },
  { title: "welcomeStep3Title", body: "welcomeStep3Body", Picture: SearchPicture },
  { title: "welcomeStep4Title", body: "welcomeStep4Body", Picture: PromptsPicture }
]

// --- Shared bits -----------------------------------------------------------

const FOCUS =
  "focus-visible:organizer-outline focus-visible:organizer-outline-2 focus-visible:organizer-outline-offset-2 focus-visible:organizer-outline-primary"
const BUTTON = `organizer-inline-flex organizer-min-h-11 organizer-cursor-pointer organizer-items-center organizer-justify-center organizer-rounded-xl organizer-px-6 organizer-text-[15px] organizer-font-semibold organizer-no-underline organizer-transition-colors ${FOCUS}`
const PRIMARY_BUTTON = `${BUTTON} organizer-bg-primary organizer-text-white hover:organizer-bg-primary-hover`
const SECONDARY_BUTTON = `${BUTTON} organizer-border organizer-border-border-default organizer-bg-bg-card organizer-text-text-primary hover:organizer-bg-bg-surface-hover`
const TEXT_LINK = `organizer-cursor-pointer organizer-rounded organizer-text-sm organizer-font-medium organizer-text-text-secondary organizer-underline-offset-4 hover:organizer-underline ${FOCUS}`

const Benefit: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <li className="organizer-flex organizer-items-start organizer-gap-2.5 organizer-text-sm organizer-text-text-primary">
    <Check
      size={16}
      strokeWidth={2.5}
      aria-hidden="true"
      className="organizer-mt-0.5 organizer-shrink-0 organizer-text-primary"
    />
    <span>{children}</span>
  </li>
)

const Welcome = () => {
  const { language, t } = usePageI18n()
  const iconUrl = useMemo(getIconUrl, [])
  const [step, setStep] = useState<"tour" | "plan">("tour")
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
    <main className="organizer-flex organizer-min-h-screen organizer-w-full organizer-flex-col organizer-items-center organizer-justify-center organizer-gap-7 organizer-bg-bg-background organizer-px-6 organizer-py-8 organizer-font-sans organizer-text-text-primary">
      <nav aria-label={t("welcomeTitle")}>
        <ol className="organizer-flex organizer-items-center organizer-gap-3 organizer-text-[13px]">
          {steps.map((item, index) => {
            const current = item.id === step
            return (
              <li key={item.id} className="organizer-flex organizer-items-center organizer-gap-3">
                {index > 0 && (
                  <span aria-hidden="true" className="organizer-h-px organizer-w-8 organizer-bg-border-default" />
                )}
                <button
                  type="button"
                  aria-current={current ? "step" : undefined}
                  onClick={() => setStep(item.id)}
                  className={`organizer-flex organizer-items-center organizer-gap-2 organizer-rounded-full ${FOCUS} ${
                    current
                      ? "organizer-font-semibold organizer-text-text-primary"
                      : "organizer-text-text-muted"
                  }`}>
                  <span
                    aria-hidden="true"
                    className={`organizer-flex organizer-h-6 organizer-w-6 organizer-items-center organizer-justify-center organizer-rounded-full organizer-text-xs organizer-font-semibold ${
                      current
                        ? "organizer-bg-primary organizer-text-white"
                        : "organizer-border organizer-border-border-default"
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

      <header className="organizer-flex organizer-max-w-2xl organizer-flex-col organizer-items-center organizer-gap-2 organizer-text-center">
        {step === "tour" && iconUrl && (
          <img src={iconUrl} alt="" width={48} height={48} className="organizer-mb-1 organizer-h-12 organizer-w-12" />
        )}
        <h1
          ref={headingRef}
          tabIndex={-1}
          className="organizer-text-balance organizer-text-[28px] organizer-font-bold organizer-leading-tight organizer-tracking-tight organizer-outline-none">
          {step === "tour" ? t("welcomeTitle") : t("welcomePlanTitle")}
        </h1>
        <p className="organizer-text-pretty organizer-text-[15px] organizer-leading-relaxed organizer-text-text-secondary">
          {step === "tour" ? t("welcomeSubtitle") : t("welcomePlanSubtitle")}
        </p>
      </header>

      {step === "tour" ? (
        <>
          <ol className="organizer-grid organizer-w-full organizer-max-w-[1120px] organizer-gap-4 sm:organizer-grid-cols-2 lg:organizer-grid-cols-4">
            {TOUR.map(({ title, body, Picture }) => (
              <li
                key={title}
                className="organizer-flex organizer-flex-col organizer-overflow-hidden organizer-rounded-2xl organizer-border organizer-border-border-default organizer-bg-bg-card">
                <div
                  aria-hidden="true"
                  className="welcome-picture organizer-flex organizer-h-[156px] organizer-items-center organizer-justify-center organizer-px-4">
                  <Picture t={t} />
                </div>
                <div className="organizer-flex organizer-flex-col organizer-gap-1 organizer-p-4">
                  <h2 className="organizer-text-[15px] organizer-font-semibold">{t(title)}</h2>
                  <p className="organizer-text-[13px] organizer-leading-relaxed organizer-text-text-secondary">
                    {t(body)}
                  </p>
                </div>
              </li>
            ))}
          </ol>

          <p className="organizer-flex organizer-max-w-2xl organizer-items-center organizer-gap-3 organizer-text-sm organizer-text-text-secondary">
            <span
              aria-hidden="true"
              className="organizer-flex organizer-h-9 organizer-w-9 organizer-shrink-0 organizer-items-center organizer-justify-center organizer-rounded-full organizer-border-2 organizer-border-primary organizer-text-text-primary">
              <PanelRight size={16} />
            </span>
            {t("welcomeWhereToFind")}
          </p>

          <footer className="organizer-flex organizer-flex-col organizer-items-center organizer-gap-3">
            <button type="button" className={PRIMARY_BUTTON} onClick={() => setStep("plan")}>
              {t("welcomeContinue")}
            </button>
            <a href={WEBSITE_URL} target="_blank" rel="noopener noreferrer" className={TEXT_LINK}>
              {t("welcomeWatchDemo")}
            </a>
          </footer>
        </>
      ) : (
        <>
          <section className="organizer-grid organizer-w-full organizer-max-w-[800px] organizer-gap-4 md:organizer-grid-cols-2">
            <div className="organizer-flex organizer-flex-col organizer-gap-4 organizer-rounded-2xl organizer-border organizer-border-border-default organizer-bg-bg-card organizer-p-6">
              <div>
                <h2 className="organizer-text-lg organizer-font-semibold">{t("free")}</h2>
                <p className="organizer-text-2xl organizer-font-bold organizer-tabular-nums">$0</p>
              </div>
              <ul className="organizer-flex organizer-flex-1 organizer-flex-col organizer-gap-2.5">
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
              <a href={GEMINI_URL} className={SECONDARY_BUTTON}>
                {t("welcomeContinueFree")}
              </a>
              <p className="organizer-text-center organizer-text-xs organizer-text-text-muted">
                {t("welcomeTrialLater")}
              </p>
            </div>

            <div className="organizer-flex organizer-flex-col organizer-gap-4 organizer-rounded-2xl organizer-border-2 organizer-border-primary organizer-bg-bg-card organizer-p-[23px]">
              <div>
                <h2 className="organizer-text-lg organizer-font-semibold">{t("paywallTitle")}</h2>
                <p className="organizer-text-2xl organizer-font-bold organizer-tabular-nums">
                  {priceOf("lifetime")}
                  <span className="organizer-ml-2 organizer-text-[13px] organizer-font-normal organizer-text-text-secondary">
                    {t("welcomeProPrice", { price: priceOf("monthly") })}
                  </span>
                </p>
              </div>
              <ul className="organizer-flex organizer-flex-1 organizer-flex-col organizer-gap-2.5">
                <Benefit>{t("benefitUnlimitedFolders")}</Benefit>
                <Benefit>{t("benefitUnlimitedBookmarks")}</Benefit>
                <Benefit>{t("welcomeProPrompts")}</Benefit>
                <Benefit>{t("featureBulkActions")}</Benefit>
              </ul>
              <button type="button" className={PRIMARY_BUTTON} onClick={() => void startTrial()}>
                {t("startFreeTrial", { days: TRIAL_DAYS })}
              </button>
              <p className="organizer-text-center organizer-text-xs organizer-text-text-muted">
                {t("trialNoCharge")}
              </p>
            </div>
          </section>

          <button type="button" className={TEXT_LINK} onClick={() => setStep("tour")}>
            {t("welcomeBack")}
          </button>
        </>
      )}
    </main>
  )
}

export default Welcome
