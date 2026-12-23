import { useEffect } from "react"

import { useModal } from "~context/ModalContext"
import { useSettings } from "~context/SettingsContext"
import { useSubscription } from "~context/SubscriptionContext"
import { consumeTrialRequest } from "~lib/trialIntent"

/** Opens the trial offer for users who asked for it on the welcome page. */
const TrialRequestTrigger = () => {
  const { settings, isLoading: settingsLoading } = useSettings()
  const { isPro, isLoading: subscriptionLoading } = useSubscription()
  const { isOpen, onOpen } = useModal()

  // Wait until the onboarding dialog is answered and closed.
  const ready =
    !settingsLoading && !subscriptionLoading && settings.hasSeenOnboarding && !isOpen

  useEffect(() => {
    if (!ready) return
    consumeTrialRequest()
      .then((requested) => {
        if (requested && !isPro) onOpen("paywall", { reason: "trial_offer" })
      })
      .catch(() => {
        // Storage is unavailable after an extension update; nothing to open.
      })
  }, [ready, isPro, onOpen])

  return null
}

export default TrialRequestTrigger
