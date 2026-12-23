import { X } from "lucide-react"
import { useEffect } from "react"
import toast from "react-hot-toast"

import { claimDomBreakageNotice } from "~lib/domBreakageNotice"
import { DOM_BREAKAGE_EVENT } from "~lib/geminiDom"
import { useI18n } from "~lib/i18n"

const TOAST_ID = "gemfolders-dom-breakage-notice"

/** Listens for DOM breakage reports and shows a calm, dismissible toast. */
const DomBreakageNotice = () => {
  const { t } = useI18n()

  useEffect(() => {
    const handleBreakage = async (event: Event) => {
      // Inserting a prompt shows its own error, so a missing prompt box is only
      // reported to analytics and doesn't alarm people who don't use prompts.
      if ((event as CustomEvent).detail?.component === "prompt_box") return
      if (!(await claimDomBreakageNotice())) return

      toast(
        (current) => (
          <span className="organizer-flex organizer-items-center organizer-gap-2">
            <span>{t("domBreakageNotice")}</span>
            <button
              type="button"
              aria-label={t("close")}
              onClick={() => toast.dismiss(current.id)}
              className="organizer-flex-shrink-0 organizer-rounded organizer-p-0.5 organizer-opacity-70 hover:organizer-opacity-100">
              <X size={14} />
            </button>
          </span>
        ),
        { id: TOAST_ID, duration: 10000 }
      )
    }

    globalThis.addEventListener(DOM_BREAKAGE_EVENT, handleBreakage)
    return () => {
      globalThis.removeEventListener(DOM_BREAKAGE_EVENT, handleBreakage)
    }
  }, [t])

  return null
}

export default DomBreakageNotice
