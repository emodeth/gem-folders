import React, { useState } from "react";
import { Download, Loader2, Check } from "lucide-react";
import { getCachedChats } from "~lib/geminiChats";
import { getFolders, getBookmarks } from "~lib/storage";
import { useI18n } from "~lib/i18n";
import { downloadTextFile, todayStamp } from "~lib/download";
import { EXPORT_V2_ENABLED } from "~lib/featureFlags";

type ExportStatus = "idle" | "exporting" | "done";

const ExportData: React.FC = () => {
  const [status, setStatus] = useState<ExportStatus>("idle");
  const { t } = useI18n();

  const handleExport = async () => {
    try {
      setStatus("exporting");

      const [chats, folders, bookmarks] = await Promise.all([
        getCachedChats(),
        getFolders(),
        getBookmarks(),
      ]);

      const exportData = {
        exportedAt: new Date().toISOString(),
        chats,
        folders,
        bookmarks,
      };

      // Full local backup (unchanged format).
      downloadTextFile(
        `gemfolders-export-${todayStamp()}.json`,
        JSON.stringify(exportData, null, 2),
        "application/json"
      );

      setStatus("done");
      setTimeout(() => setStatus("idle"), 2000);
    } catch (error) {
      console.error("Export failed:", error);
      setStatus("idle");
    }
  };

  const Icon = status === "idle" ? Download : status === "exporting" ? Loader2 : Check;
  const idleLabel = EXPORT_V2_ENABLED ? t("exportBackup") : t("exportChats");
  const label = status === "idle" ? idleLabel : status === "exporting" ? t("exporting") : t("exported");

  return (
    <button
      onClick={handleExport}
      disabled={status === "exporting"}
      className="organizer-flex organizer-items-center organizer-gap-2 organizer-px-3 organizer-py-1.5 organizer-rounded-lg organizer-text-sm organizer-font-medium organizer-bg-bg-button-surface organizer-text-text-primary hover:organizer-opacity-90 organizer-transition-all organizer-cursor-pointer disabled:organizer-opacity-50 disabled:organizer-cursor-not-allowed"
    >
      <Icon
        size={15}
        className={status === "exporting" ? "organizer-animate-spin" : ""}
      />
      {label}
    </button>
  );
};

export default ExportData;
