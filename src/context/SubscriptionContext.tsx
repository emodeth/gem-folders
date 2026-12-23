import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState
} from "react"

import { setAnalyticsTier, track } from "~lib/analytics"
import { isTrialAvailable } from "~lib/paywall"
import { supabase } from "~lib/supabase"
import {
  resolveAccessLevel,
  type AccessLevel,
  type UserAccess
} from "~types/subscription"

import { useAuth } from "./AuthContext"

interface SubscriptionContextType {
  userAccess: UserAccess | null
  isLoading: boolean
  isPro: boolean
  accessLevel: AccessLevel
  /** True while an unexpired trial is the user's only access. */
  isTrial: boolean
  trialEndsAt: Date | null
  /** Signed in, no paid access, and the trial was never used. */
  trialAvailable: boolean
  startTrial: () => Promise<{ granted: boolean }>
  refreshSubscription: () => Promise<void>
}

export interface StartTrialResponse {
  granted: boolean
  access_status: string
  current_period_end: string | null
  trial_used_at: string | null
}

export const SubscriptionContext = createContext<SubscriptionContextType | undefined>(
  undefined
)

export const SubscriptionProvider: React.FC<{ children: React.ReactNode }> = ({
  children
}) => {
  const { user } = useAuth()
  const [userAccess, setUserAccess] = useState<UserAccess | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const userAccessRef = useRef<UserAccess | null>(null)
  userAccessRef.current = userAccess

  const fetchUserAccess = useCallback(async () => {
    if (!user?.id) {
      setUserAccess(null)
      setIsLoading(false)
      return
    }

    try {
      const { data, error } = await supabase
        .from("user_access")
        .select("*")
        .eq("user_id", user.id)
        .single()

      if (error) {
        if (error.code === "PGRST116") {
          setUserAccess(null)
        } else {
          console.error("Error fetching user access:", error)
        }
      } else {
        setUserAccess(data)
      }
    } catch (err) {
      console.error("Error fetching subscription:", err)
    } finally {
      setIsLoading(false)
    }
  }, [user?.id])

  const refreshSubscription = useCallback(async () => {
    setIsLoading(true)
    await fetchUserAccess()
  }, [fetchUserAccess])

  useEffect(() => {
    fetchUserAccess()
  }, [fetchUserAccess])

  useEffect(() => {
    if (!user?.id) return

    const channel = supabase
      .channel(`user_access_${user.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "user_access",
          filter: `user_id=eq.${user.id}`
        },
        (payload) => {
          if (payload.eventType === "DELETE") {
            setUserAccess(null)
          } else {
            const next = payload.new as UserAccess
            // payload.old only has the key columns, so compare with state.
            const prev = userAccessRef.current
            const paid = (s?: string | null) =>
              s === "lifetime" || s === "pro" || s === "yearly" || s === "premium"
            if (paid(next.access_status) && !paid(prev?.access_status ?? null)) {
              track("purchase_completed", {
                plan:
                  next.access_status === "lifetime"
                    ? "lifetime"
                    : next.access_status === "yearly"
                      ? "yearly"
                      : "monthly"
              })
            }
            setUserAccess(next)
          }
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [user?.id])

  // Re-evaluates access when the current period (e.g. a trial) runs out.
  const [expiryTick, setExpiryTick] = useState(0)
  useEffect(() => {
    const end = userAccess?.current_period_end
    if (!end || userAccess?.access_status === "lifetime") return
    const ms = new Date(end).getTime() - Date.now()
    // setTimeout overflows above ~24.8 days; longer periods are re-checked on reload.
    if (!(ms > 0) || ms > 2 ** 31 - 1) return
    const timer = setTimeout(() => setExpiryTick((n) => n + 1), ms + 1000)
    return () => clearTimeout(timer)
  }, [userAccess?.current_period_end, userAccess?.access_status])

  const accessLevel: AccessLevel = useMemo(
    () => resolveAccessLevel(userAccess),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [userAccess, expiryTick]
  )

  const isPro = accessLevel !== "free"
  const isTrial = accessLevel === "trial"
  const trialEndsAt = useMemo(
    () =>
      isTrial && userAccess?.current_period_end
        ? new Date(userAccess.current_period_end)
        : null,
    [isTrial, userAccess?.current_period_end]
  )
  const trialAvailable = useMemo(
    () => !isLoading && isTrialAvailable(!!user?.id, userAccess),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [isLoading, user?.id, userAccess, expiryTick]
  )

  const startTrial = useCallback(async (): Promise<{ granted: boolean }> => {
    const {
      data: { session }
    } = await supabase.auth.getSession()
    if (!session?.access_token) throw new Error("Not signed in")

    const res = await fetch(
      `${process.env.PLASMO_PUBLIC_SUPABASE_URL}/functions/v1/start-trial`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${session.access_token}`,
          "Content-Type": "application/json"
        }
      }
    )
    if (!res.ok) throw new Error(`start-trial failed (${res.status})`)
    const body = (await res.json()) as StartTrialResponse
    if (body.granted) track("trial_started")
    await fetchUserAccess()
    return { granted: body.granted === true }
  }, [fetchUserAccess])

  useEffect(() => {
    if (isLoading) return
    setAnalyticsTier(user?.id ? accessLevel : "anon")
  }, [accessLevel, isLoading, user?.id])

  const value = useMemo(
    () => ({
      userAccess,
      isLoading,
      isPro,
      accessLevel,
      isTrial,
      trialEndsAt,
      trialAvailable,
      startTrial,
      refreshSubscription
    }),
    [
      userAccess,
      isLoading,
      isPro,
      accessLevel,
      isTrial,
      trialEndsAt,
      trialAvailable,
      startTrial,
      refreshSubscription
    ]
  )

  return (
    <SubscriptionContext.Provider value={value}>
      {children}
    </SubscriptionContext.Provider>
  )
}

export const useSubscription = () => {
  const context = useContext(SubscriptionContext)
  if (context === undefined) {
    throw new Error(
      "useSubscription must be used within a SubscriptionProvider"
    )
  }
  return context
}
