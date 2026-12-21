import { useEffect, useState } from "react"
import { supabase } from "~lib/supabase"
import "./options.css"

const GEMINI_URL = "https://gemini.google.com"

// This page doubles as the sign-in callback. Chrome also opens it from
// "Extension options", where there is nothing to sign in to. Read the URL at
// module load: Supabase strips the auth params once it has consumed them.
const IS_AUTH_CALLBACK = (() => {
  const { hash, search } = globalThis.location
  return (
    /access_token|refresh_token|error/.test(hash) ||
    /[?&](code|error)=/.test(search)
  )
})()

const IndexOptions = () => {
  const signingIn = IS_AUTH_CALLBACK
  const [status, setStatus] = useState("Signing in to Gemfolders...")

  useEffect(() => {
    if (!signingIn) return

    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN" && session) {
        setStatus("Signed in successfully! You are being redirected to Gemini")

        setTimeout(() => {
          globalThis.location.href = GEMINI_URL
        }, 1000)
      } else if (event === "SIGNED_OUT") {
        setStatus("Couldn't sign in or session expired.")
      }
    })

    return () => data.subscription.unsubscribe()
  }, [signingIn])

  if (!signingIn) {
    return (
      <div className="options-container">
        <div className="options-card">
          <h2 className="title">Gemfolders</h2>
          <p className="status">
            Gemfolders settings live inside Gemini. Open Gemini, click the
            Gemfolders button and choose Settings.
          </p>
          <a className="options-link" href={GEMINI_URL}>
            Open Gemini
          </a>
        </div>
      </div>
    )
  }

  return (
    <div className="options-container">
      <div className="options-card">
        <div className="spinner"></div>

        <h2 className="title">Gemfolders</h2>
        <p className="status">{status}</p>
      </div>
    </div>
  )
}

export default IndexOptions
