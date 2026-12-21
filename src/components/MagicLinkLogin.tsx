import { useState } from "react"
import { MAGIC_LINK_PENDING_KEY } from "~context/AuthContext"
import toast from "react-hot-toast"
import { Send } from "lucide-react"

import { detectBrowser } from "~lib/browser"
import { supabase } from "~lib/supabase"
import { Input } from "~components/ui/Input"
import { useI18n } from "~lib/i18n"

function MagicLinkLogin() {
  const [email, setEmail] = useState("")
  const [loading, setLoading] = useState(false)
  const { t } = useI18n()

  const handleMagicLinkLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    try {
      // Chrome keeps using the project's Site URL unchanged. Edge and Firefox
      // have a different extension origin (Firefox's is random per install),
      // so send the link back to this build's own options page. The URL must
      // be allowed in Supabase Auth > URL Configuration > Redirect URLs.
      const { error } = await supabase.auth.signInWithOtp({
        email,
        ...(detectBrowser() === "chrome"
          ? {}
          : {
              options: {
                emailRedirectTo: chrome.runtime.getURL("options.html")
              }
            })
      })
      if (error) throw error
      chrome.storage.local.set({ [MAGIC_LINK_PENDING_KEY]: Date.now() })
      toast.success(t("magicSent"))
    } catch (error) {
      toast.error(error.error_description || error.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <form onSubmit={handleMagicLinkLogin}>
      <h3 className="organizer-text-text-primary organizer-font-medium organizer-text-sm organizer-mb-2">
        {t("loginMagic")}
      </h3>
      <p className="organizer-text-text-secondary organizer-text-xs organizer-mb-3 organizer-leading-relaxed">
        {t("magicHelp")}
      </p>

      <div className="organizer-mb-3">
        <Input
          size="sm"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="example@mail.com"
          required
        />
      </div>

      <button
        type="submit"
        disabled={loading}
        className="organizer-w-full organizer-bg-bg-button-surface organizer-text-sm organizer-text-text-primary organizer-font-medium organizer-py-1.5 organizer-rounded-lg organizer-flex organizer-items-center organizer-justify-center organizer-gap-2 hover:organizer-opacity-90 organizer-transition-opacity organizer-cursor-pointer disabled:organizer-opacity-50 disabled:organizer-cursor-not-allowed"
      >
        <span>{loading ? t("sending") : t("sendMagic")}</span>
        <Send size={14} className="organizer-text-primary" />
      </button>
    </form>
  )
}

export default MagicLinkLogin
