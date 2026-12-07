import { useEffect, useState } from "react"
import { supabase } from "~lib/supabase"
import "./options.css"

const GEMINI_URL = "https://gemini.google.com"
const SIGN_IN_TIMEOUT_MS = 15000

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

const IndexOptions = () => {
  const [view, setView] = useState<View>(() =>
    HAS_AUTH_PARAMS ? "signing-in" : "idle"
  )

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
      </div>
    </div>
  )
}

export default IndexOptions
