import { useEffect, useMemo } from "react"

import { track } from "~lib/analytics"
import { usePageI18n } from "~lib/i18n"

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

const STEPS = [
  { title: "welcomeStep1Title", body: "welcomeStep1Body" },
  { title: "welcomeStep2Title", body: "welcomeStep2Body" },
  { title: "welcomeStep3Title", body: "welcomeStep3Body" }
] as const

const Welcome = () => {
  const { language, t } = usePageI18n()
  const iconUrl = useMemo(getIconUrl, [])

  useEffect(() => {
    track("welcome_page_viewed")
  }, [])

  useEffect(() => {
    document.documentElement.lang = language
    document.title = t("welcomeTitle")
  }, [language, t])

  return (
    <main className="organizer-min-h-screen organizer-w-full organizer-flex organizer-items-center organizer-justify-center organizer-px-6 organizer-py-12 organizer-font-sans organizer-bg-bg-background">
      <div className="organizer-w-full organizer-max-w-3xl organizer-flex organizer-flex-col organizer-gap-10">
        <header className="organizer-flex organizer-flex-col organizer-items-center organizer-text-center organizer-gap-4">
          {iconUrl && (
            <img
              src={iconUrl}
              alt=""
              width={56}
              height={56}
              className="organizer-h-14 organizer-w-14 organizer-rounded-2xl"
            />
          )}
          <h1 className="organizer-text-3xl sm:organizer-text-4xl organizer-font-bold organizer-tracking-tight organizer-text-text-primary">
            {t("welcomeTitle")}
          </h1>
          <p className="organizer-max-w-xl organizer-text-base organizer-leading-relaxed organizer-text-text-secondary">
            {t("welcomeSubtitle")}
          </p>
        </header>

        <section className="organizer-grid organizer-gap-6 md:organizer-grid-cols-2 organizer-items-stretch">
          <div className="organizer-flex organizer-flex-col organizer-gap-3 organizer-rounded-2xl organizer-border organizer-border-border-default organizer-bg-bg-card organizer-p-6">
            <h2 className="organizer-text-xs organizer-font-semibold organizer-uppercase organizer-tracking-wider organizer-text-text-muted">
              {t("welcomeStepsTitle")}
            </h2>
            <ol className="organizer-flex organizer-flex-col organizer-gap-5 organizer-m-0 organizer-p-0 organizer-list-none">
              {STEPS.map((step, index) => (
                <li key={step.title} className="organizer-flex organizer-gap-4">
                  <span
                    aria-hidden="true"
                    className="organizer-flex organizer-h-8 organizer-w-8 organizer-shrink-0 organizer-items-center organizer-justify-center organizer-rounded-full organizer-bg-primary organizer-text-sm organizer-font-semibold organizer-text-white">
                    {index + 1}
                  </span>
                  <div className="organizer-flex organizer-flex-col organizer-gap-1">
                    <h3 className="organizer-text-base organizer-font-semibold organizer-text-text-primary">
                      {t(step.title)}
                    </h3>
                    <p className="organizer-text-sm organizer-leading-relaxed organizer-text-text-secondary">
                      {t(step.body)}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </div>

          <a
            href={WEBSITE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="organizer-group organizer-flex organizer-flex-col organizer-overflow-hidden organizer-rounded-2xl organizer-border organizer-border-border-default organizer-bg-bg-card organizer-no-underline organizer-transition-shadow hover:organizer-shadow-lg focus-visible:organizer-outline focus-visible:organizer-outline-2 focus-visible:organizer-outline-primary">
            <div className="organizer-relative organizer-flex organizer-flex-1 organizer-min-h-[200px] organizer-items-center organizer-justify-center welcome-media-poster">
              {iconUrl && (
                <img
                  src={iconUrl}
                  alt=""
                  width={96}
                  height={96}
                  className="organizer-h-24 organizer-w-24 organizer-opacity-90 organizer-transition-transform group-hover:organizer-scale-105"
                />
              )}
              <span
                aria-hidden="true"
                className="organizer-absolute organizer-flex organizer-h-14 organizer-w-14 organizer-items-center organizer-justify-center organizer-rounded-full organizer-bg-white/90 organizer-shadow-md organizer-transition-transform group-hover:organizer-scale-110">
                <svg
                  viewBox="0 0 24 24"
                  width="22"
                  height="22"
                  fill="#07f"
                  className="organizer-ml-1">
                  <path d="M8 5v14l11-7z" />
                </svg>
              </span>
            </div>
            <div className="organizer-flex organizer-flex-col organizer-gap-1 organizer-px-6 organizer-py-4">
              <span className="organizer-text-base organizer-font-semibold organizer-text-text-primary">
                {t("welcomeWatchDemo")}
              </span>
              <span className="organizer-text-sm organizer-text-text-muted">
                {t("welcomeMediaCaption")}
              </span>
            </div>
          </a>
        </section>

        <footer className="organizer-flex organizer-flex-col organizer-items-center organizer-gap-4 organizer-text-center">
          <a
            href={GEMINI_URL}
            className="organizer-inline-flex organizer-items-center organizer-justify-center organizer-rounded-xl organizer-bg-primary organizer-px-8 organizer-py-3 organizer-text-base organizer-font-semibold organizer-text-white organizer-no-underline organizer-shadow-sm organizer-transition-colors hover:organizer-bg-primary-hover focus-visible:organizer-outline focus-visible:organizer-outline-2 focus-visible:organizer-outline-offset-2 focus-visible:organizer-outline-primary">
            {t("welcomeOpenGemini")}
          </a>
          <p className="organizer-max-w-md organizer-text-xs organizer-text-text-muted">
            {t("welcomeFooter")}
          </p>
        </footer>
      </div>
    </main>
  )
}

export default Welcome
