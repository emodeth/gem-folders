import React, { useState } from "react"
import toast from "react-hot-toast"

import { useAuth } from "~context/AuthContext"
import { supportsChromeAuthToken } from "~lib/browser"
import { signInWithGoogle } from "~lib/googleAuth"
import { GOOGLE_WEB_AUTH_NOT_CONFIGURED } from "~lib/webAuthFlow"

import MagicLinkLogin from "./MagicLinkLogin"
import GoogleIcon from "./ui/GoogleIcon"
import { useI18n } from "~lib/i18n"

// On Edge and Firefox Google sign-in goes through launchWebAuthFlow, which
// needs extra OAuth setup, so the email link is shown first there.
const PREFER_MAGIC_LINK = !supportsChromeAuthToken()
// Without a web OAuth client the flow can't work, so don't offer it.
const SHOW_GOOGLE =
  !PREFER_MAGIC_LINK || !!process.env.PLASMO_PUBLIC_GOOGLE_WEB_CLIENT_ID

const LoggedOutView: React.FC = () => {
  const [isLoading, setIsLoading] = useState(false)
  const { refreshSession } = useAuth()
  const { t } = useI18n()

  const handleGoogleSignIn = async () => {
    setIsLoading(true)
    try {
      const { error } = await signInWithGoogle()
      if (error) {
        toast.error(
          error.message === GOOGLE_WEB_AUTH_NOT_CONFIGURED
            ? t("googleWebAuthUnavailable")
            : error.message || t("signInFailed")
        )
      } else {
        await refreshSession()
        globalThis.location.reload()
        toast.success(t("signInSuccess"), { duration: 1000 })
      }
    } catch (error) {
      toast.error(t("unexpectedError"))
      console.error("Google sign-in error:", error)
    } finally {
      setIsLoading(false)
    }
  }

  const googleSection = (
    <div className={PREFER_MAGIC_LINK ? "organizer-mt-6" : "organizer-mb-6"}>
      <h3 className="organizer-text-text-primary organizer-font-bold organizer-text-sm organizer-mb-2">
        {PREFER_MAGIC_LINK ? t("orSignInWithGoogle") : t("connectGoogle")}
      </h3>
      <button
        onClick={handleGoogleSignIn}
        disabled={isLoading}
        className="organizer-w-full organizer-bg-bg-button-surface organizer-text-sm organizer-text-text-primary organizer-font-medium organizer-py-1.5 organizer-rounded-lg organizer-flex organizer-items-center organizer-justify-center organizer-gap-2 hover:organizer-opacity-90 organizer-transition-opacity organizer-cursor-pointer disabled:organizer-opacity-50 disabled:organizer-cursor-not-allowed"
      >
        <GoogleIcon size={18} />
        <span>{isLoading ? t("signingIn") : t("signInGoogle")}</span>
      </button>
    </div>
  )

  return (
    <div className="organizer-flex organizer-flex-col organizer-h-full organizer-px-1">
      {PREFER_MAGIC_LINK ? (
        <>
          <p className="organizer-text-primary organizer-text-xs organizer-font-medium organizer-mb-2">
            {t("magicRecommended")}
          </p>
          <MagicLinkLogin />
          {SHOW_GOOGLE && googleSection}
        </>
      ) : (
        <>
          {googleSection}
          <MagicLinkLogin />
        </>
      )}
      <div className="organizer-mt-4">
        <p className="organizer-text-text-secondary organizer-text-xs organizer-leading-relaxed">
          {t("emailHelp", { email: "emirhankeskindev@gmail.com" })}
        </p>
      </div>
    </div>
  )
}

export default LoggedOutView
