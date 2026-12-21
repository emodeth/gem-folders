import {
  identifyUser,
  initAnalyticsBackground,
  trackBackground
} from "~lib/analyticsBackground"
import { detectBrowser, supportsChromeAuthToken } from "~lib/browser"
import { handleInstalled, refreshUninstallUrl } from "~lib/installFlow"
import { supabase } from "~lib/supabase"
import {
  buildGoogleAuthUrl,
  createState,
  GOOGLE_WEB_AUTH_NOT_CONFIGURED,
  parseAuthRedirect
} from "~lib/webAuthFlow"
import { buildCheckoutUrl, POLAR_CHECKOUT_LINKS } from "~types/subscription"

export type GoogleAuthMessage = {
  type: "GOOGLE_SIGN_IN"
}

export type GoogleAuthResponse = {
  success: boolean
  error?: string
  email?: string
}

const SUPABASE_URL = process.env.PLASMO_PUBLIC_SUPABASE_URL
const GOOGLE_AUTH_FUNCTION_URL = `${SUPABASE_URL}/functions/v1/google-auth`
// "Web application" OAuth client used by launchWebAuthFlow on Edge/Firefox.
// The Chrome-type client in manifest.oauth2 only works with getAuthToken.
const GOOGLE_WEB_CLIENT_ID = process.env.PLASMO_PUBLIC_GOOGLE_WEB_CLIENT_ID || ""

initAnalyticsBackground()

chrome.runtime.onInstalled.addListener((details) => {
  void handleInstalled(details)
})

// Refresh the uninstall URL on every service-worker start so the
// days-since-install value stays roughly current.
void refreshUninstallUrl()

// Sign in With Google

chrome.runtime.onMessage.addListener(
  (message: GoogleAuthMessage, _sender, sendResponse) => {
    if (message.type === "GOOGLE_SIGN_IN") {
      handleGoogleSignIn()
        .then((result) => {
          sendResponse(result)
        })
        .catch((error) => {
          sendResponse({ success: false, error: error.message })
        })
      return true
    }
  }
)

async function handleGoogleSignIn(): Promise<GoogleAuthResponse> {
  try {
    const useChromeToken =
      supportsChromeAuthToken(detectBrowser()) &&
      typeof chrome.identity?.getAuthToken === "function"

    if (!useChromeToken && !GOOGLE_WEB_CLIENT_ID) {
      return { success: false, error: GOOGLE_WEB_AUTH_NOT_CONFIGURED }
    }

    const accessToken = useChromeToken
      ? await getAuthToken()
      : await getWebAuthFlowToken()

    if (!accessToken) {
      return {
        success: false,
        error: "Failed to get Google authentication token"
      }
    }

    const response = await fetch(GOOGLE_AUTH_FUNCTION_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ access_token: accessToken })
    })

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}))
      return {
        success: false,
        error: errorData.error || "Failed to authenticate with Google"
      }
    }

    const { token_hash, type, email } = await response.json()

    if (!token_hash) {
      return {
        success: false,
        error: "Failed to get authentication token"
      }
    }

    const { error: verifyError } = await supabase.auth.verifyOtp({
      token_hash,
      type: type || "magiclink"
    })

    if (verifyError) {
      console.error("Verify OTP error:", verifyError)
      return {
        success: false,
        error: verifyError.message
      }
    }

    const { data: signedIn } = await supabase.auth.getSession()
    if (signedIn.session?.user) {
      await identifyUser(signedIn.session.user.id)
      await trackBackground("signed_in", { method: "google" })
    }

    return {
      success: true,
      email
    }
  } catch (error) {
    console.error("Google sign-in error:", error)
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Unknown error during Google sign-in"
    }
  }
}

function getAuthToken(): Promise<string | null> {
  return new Promise((resolve) => {
    chrome.identity.getAuthToken({ interactive: true }, (token) => {
      if (chrome.runtime.lastError) {
        console.error("Chrome identity error:", chrome.runtime.lastError)
        resolve(null)
        return
      }
      resolve(token || null)
    })
  })
}

type IdentityApi = Pick<
  typeof chrome.identity,
  "launchWebAuthFlow" | "getRedirectURL"
>

// Firefox exposes the promise-based API on `browser`; Chrome/Edge MV3 return
// a promise from chrome.identity.launchWebAuthFlow when no callback is given.
const identityApi = (): IdentityApi | undefined =>
  (globalThis as { browser?: { identity?: IdentityApi } }).browser?.identity ??
  chrome.identity

async function getWebAuthFlowToken(): Promise<string | null> {
  const identity = identityApi()
  if (!identity?.launchWebAuthFlow || !identity.getRedirectURL) return null
  const state = createState()
  const url = buildGoogleAuthUrl({
    clientId: GOOGLE_WEB_CLIENT_ID,
    // Edge: https://<extension-id>.chromiumapp.org/
    // Firefox: https://<hash>.extensions.allizom.org/
    redirectUri: identity.getRedirectURL(),
    state
  })
  try {
    const redirectUrl = await identity.launchWebAuthFlow({
      url,
      interactive: true
    })
    const result = parseAuthRedirect(redirectUrl, state)
    if (result.error) {
      console.error("Web auth flow error:", result.error)
      return null
    }
    return result.accessToken
  } catch (error) {
    // Includes the user closing the popup.
    console.error(
      "Web auth flow failed:",
      error instanceof Error ? error.message : error
    )
    return null
  }
}

// Gemfolders website payment redirection

chrome.runtime.onMessageExternal.addListener(
  (request, _sender, sendResponse) => {
    if (request.action === "TRIGGER_PURCHASE") {
      ;(async () => {
        try {
          const { data: session } = await supabase.auth.getSession()
          const user = session?.session?.user

          if (user && user.email) {
            // Yearly was retired; old website buttons fall back to lifetime.
            const url: string =
              request.plan === "Monthly"
                ? POLAR_CHECKOUT_LINKS.monthly
                : POLAR_CHECKOUT_LINKS.lifetime
            const checkoutUrl = buildCheckoutUrl(url, user)

            chrome.tabs.create({ url: checkoutUrl })
            sendResponse({ success: true, message: "Redirecting to payment" })
          } else {
            chrome.tabs.create({
              url: chrome.runtime.getURL("tabs/login-required.html")
            })
            sendResponse({
              success: false,
              message: "User not logged in, opened login page"
            })
          }
        } catch (e) {
          console.error("Error in external message handler:", e)
          sendResponse({ success: false, error: "Internal error" })
        }
      })()
    }
    // Return true to indicate we wish to send a response asynchronously
    return true
  }
)
