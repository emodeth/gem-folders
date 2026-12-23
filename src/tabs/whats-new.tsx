import { useEffect } from "react"

import { usePageI18n } from "~lib/i18n"

import "./whats-new.css"

const WEBSITE_URL = "https://www.gemfolders.com"

// Opened after updates only when WHATS_NEW_TAB_ENABLED is true.
const WhatsNew = () => {
  const { language, t } = usePageI18n()

  useEffect(() => {
    document.documentElement.lang = language
    document.title = t("whatsNewTitle")
  }, [language, t])

  return (
    <main className="organizer-min-h-screen organizer-w-full organizer-flex organizer-items-center organizer-justify-center organizer-px-6 organizer-py-12 organizer-font-sans organizer-bg-bg-background">
      <div className="organizer-w-full organizer-max-w-md organizer-flex organizer-flex-col organizer-items-center organizer-gap-4 organizer-text-center organizer-rounded-2xl organizer-border organizer-border-border-default organizer-bg-bg-card organizer-p-8">
        <h1 className="organizer-text-2xl organizer-font-bold organizer-text-text-primary">
          {t("whatsNewTitle")}
        </h1>
        <p className="organizer-text-sm organizer-leading-relaxed organizer-text-text-secondary">
          {t("whatsNewBody")}
        </p>
        <a
          href={WEBSITE_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="organizer-inline-flex organizer-items-center organizer-justify-center organizer-rounded-xl organizer-bg-primary organizer-px-6 organizer-py-2.5 organizer-text-sm organizer-font-semibold organizer-text-white organizer-no-underline hover:organizer-bg-primary-hover">
          {t("whatsNewSeeChangelog")}
        </a>
      </div>
    </main>
  )
}

export default WhatsNew
