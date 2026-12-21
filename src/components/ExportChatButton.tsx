import { FileText } from "lucide-react"
import React from "react"
import toast from "react-hot-toast"

import { useTierLimits } from "~context/TierLimitsContext"
import { exportOpenChatMarkdown } from "~lib/exportActions"
import { useI18n } from "~lib/i18n"

/** Pro: exports the chat open in Gemini as Markdown, read from the page. */
const ExportChatButton: React.FC = () => {
  const { t } = useI18n()
  const { hasUnlimitedAccess, showPaywall } = useTierLimits()

  const handleClick = () => {
    if (!hasUnlimitedAccess) {
      showPaywall("export limit")
      return
    }
    const result = exportOpenChatMarkdown({
      user: t("exportUserLabel"),
      model: t("exportModelLabel")
    })
    if (result === "ok") toast.success(t("exportDone"))
    else if (result === "unsupported") toast(t("exportChatUnsupported"))
    else toast(t("exportNoOpenChat"))
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      className="organizer-flex organizer-items-center organizer-gap-2 organizer-px-3 organizer-py-2 organizer-rounded-md organizer-text-sm organizer-font-medium organizer-bg-bg-surface-hover organizer-text-text-primary hover:organizer-opacity-90 organizer-transition-all organizer-cursor-pointer">
      <FileText size={15} />
      {t("exportOpenChat")}
      {!hasUnlimitedAccess && (
        <span className="organizer-ml-auto organizer-rounded-full organizer-bg-[var(--color-primary)] organizer-px-2 organizer-py-0.5 organizer-text-[11px] organizer-font-semibold organizer-text-white">
          {t("proBadge")}
        </span>
      )}
    </button>
  )
}

export default ExportChatButton
