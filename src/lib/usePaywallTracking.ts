import { useEffect } from "react"

import { track } from "./analytics"
import { limitTypeForReason, toPaywallReason } from "./analyticsSchema"

/** Tracks a paywall view once per mount, plus limit_hit when a limit caused it. */
export function usePaywallTracking(kind: "paywall" | "sign_in", rawReason: unknown) {
  useEffect(() => {
    const reason = toPaywallReason(rawReason)
    const limitType = limitTypeForReason(reason)
    if (limitType) track("limit_hit", { limit_type: limitType })
    track(kind === "paywall" ? "paywall_viewed" : "sign_in_prompt_viewed", { reason })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
}
