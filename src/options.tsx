import { useEffect, useState } from "react"
import { track } from "~lib/analytics"
import { usePageI18n } from "~lib/i18n"
import { supabase } from "~lib/supabase"
import { buildCheckoutUrl, POLAR_CHECKOUT_LINKS } from "~types/subscription"
import "./options.css"

const GEMINI_URL = "https://gemini.google.com"
const SIGN_IN_TIMEOUT_MS = 15000
const UPGRADE_HASH = "#upgrade"

type View = "signing-in" | "signed-in" | "idle" | "failed"

// This page doubles as the sign-in callback. Chrome also opens it from
// "Extension options", where no sign-in is in progress, so only show the
// waiting state when the URL actually carries auth parameters.
// Read once at module load: Supabase strips the tokens from the URL after it
// has processed them, which can happen before the first render.
const HAS_AUTH_PARAMS = /(access_token|refresh_token|code|token_hash|error)=/.test(
  `${globalThis.location.hash}${globalThis.location.search}`
)

const MESSAGES: Record<View, string> = {
  "signing-in": "Signing in to Gemfolders...",
  "signed-in": "Signed in successfully! You are being redirected to Gemini",
  idle: "Gemfolders settings live inside Gemini. Open Gemini and click the Gemfolders button to manage your folders, bookmarks and settings.",
  failed: "Couldn't sign in or session expired. Please try again from Gemini."
}

const isUpgradeHash = () => globalThis.location.hash === UPGRADE_HASH

type CheckoutUser = { id?: string | null; email?: string | null }

// Upgrade view (options.html#upgrade). Firefox has no externally_connectable,
// so the website can't start a checkout through the extension there. This
// page is the in-extension entry point instead: it is linked from the idle
// options view (about:addons > Gemfolders > Options) and works in every
// browser.
const UpgradeView = () => {
  const { t } = usePageI18n()
  const [user, setUser] = useState<CheckoutUser | null | undefined>(undefined)

  useEffect(() => {
    let active = true
    supabase.auth.getSession().then(({ data }) => {
      if (active) setUser(data.session?.user ?? null)
    })
    return () => {
      active = false
    }
  }, [])

  const openCheckout = (plan: "monthly" | "lifetime") => {
    if (!user) return
    track("plan_clicked", { plan })
    globalThis.open(
      buildCheckoutUrl(POLAR_CHECKOUT_LINKS[plan], user),
      "_blank",
      "noopener"
    )
  }

  return (
    <div className="options-container">
      <div className="options-card">
        <h2 className="title">{t("upgradeTitle")}</h2>
        {user === undefined ? (
          <div className="spinner"></div>
        ) : user ? (
          <>
            <p className="status">{t("upgradeSubtitle")}</p>
            <div className="options-plans">
              <button
                type="button"
                className="options-link options-plan"
                onClick={() => openCheckout("lifetime")}>
                {t("upgradeLifetime")}
              </button>
              <button
                type="button"
                className="options-link options-link-secondary options-plan"
                onClick={() => openCheckout("monthly")}>
                {t("upgradeMonthly")}
              </button>
            </div>
          </>
        ) : (
          <>
            <p className="status">{t("upgradeSignInFirst")}</p>
            <a className="options-link" href={GEMINI_URL}>
              {t("welcomeOpenGemini")}
            </a>
          </>
        )}
      </div>
    </div>
  )
}

const IndexOptions = () => {
  const { t } = usePageI18n()
  const [showUpgrade, setShowUpgrade] = useState(
    () => !HAS_AUTH_PARAMS && isUpgradeHash()
  )
  const [view, setView] = useState<View>(() =>
    HAS_AUTH_PARAMS ? "signing-in" : "idle"
  )

  useEffect(() => {
    const onHashChange = () => setShowUpgrade(isUpgradeHash())
    globalThis.addEventListener("hashchange", onHashChange)
    return () => globalThis.removeEventListener("hashchange", onHashChange)
  }, [])

  useEffect(() => {
    let redirectTimer: ReturnType<typeof setTimeout> | undefined

    const timeout = setTimeout(() => {
      setView((current) => (current === "signing-in" ? "failed" : current))
    }, SIGN_IN_TIMEOUT_MS)

    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN" && session) {
        setView((current) => {
          if (current !== "signing-in") return current
          redirectTimer = setTimeout(() => {
            globalThis.location.href = GEMINI_URL
          }, 1000)
          return "signed-in"
        })
      } else if (event === "SIGNED_OUT") {
        setView((current) => (current === "signing-in" ? "failed" : current))
      }
    })

    return () => {
      clearTimeout(timeout)
      if (redirectTimer) clearTimeout(redirectTimer)
      data.subscription.unsubscribe()
    }
  }, [])

  if (showUpgrade) return <UpgradeView />

  const isWaiting = view === "signing-in" || view === "signed-in"

  return (
    <div className="options-container">
      <div className="options-card">
        {isWaiting && <div className="spinner"></div>}

        <h2 className="title">Gemfolders</h2>
        <p className="status">{MESSAGES[view]}</p>

        {!isWaiting && (
          <a className="options-link" href={GEMINI_URL}>
            Open Gemini
          </a>
        )}
        {view === "idle" && (
          <p>
            <a className="options-secondary-link" href={UPGRADE_HASH}>
              {t("upgradeLink")}
            </a>
          </p>
        )}
      </div>
    </div>
  )
}

export default IndexOptions
