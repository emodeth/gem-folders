// Google OAuth implicit flow for identity.launchWebAuthFlow (Edge, Firefox).
// Pure helpers only, so the URL building and parsing can be unit tested.

export const GOOGLE_AUTH_ENDPOINT = "https://accounts.google.com/o/oauth2/v2/auth"

export const GOOGLE_WEB_AUTH_SCOPES = ["email", "profile"] as const

/** Error code the UI maps to an i18n message (no client id in this build). */
export const GOOGLE_WEB_AUTH_NOT_CONFIGURED = "GOOGLE_WEB_AUTH_NOT_CONFIGURED"

export interface GoogleAuthUrlOptions {
  clientId: string
  redirectUri: string
  state: string
  scopes?: readonly string[]
}

export function buildGoogleAuthUrl({
  clientId,
  redirectUri,
  state,
  scopes = GOOGLE_WEB_AUTH_SCOPES
}: GoogleAuthUrlOptions): string {
  if (!clientId) throw new Error(GOOGLE_WEB_AUTH_NOT_CONFIGURED)
  const url = new URL(GOOGLE_AUTH_ENDPOINT)
  url.searchParams.set("client_id", clientId)
  url.searchParams.set("response_type", "token")
  url.searchParams.set("redirect_uri", redirectUri)
  url.searchParams.set("scope", scopes.join(" "))
  url.searchParams.set("state", state)
  url.searchParams.set("prompt", "select_account")
  url.searchParams.set("include_granted_scopes", "true")
  return url.toString()
}

export type AuthRedirectResult =
  | { accessToken: string; error?: undefined }
  | { accessToken?: undefined; error: string }

/**
 * Reads the access token from the redirect URL. The implicit flow returns it
 * in the fragment; errors can come back in either the fragment or the query.
 */
export function parseAuthRedirect(
  redirectUrl: string | undefined | null,
  expectedState: string
): AuthRedirectResult {
  if (!redirectUrl) return { error: "No redirect URL" }
  let url: URL
  try {
    url = new URL(redirectUrl)
  } catch {
    return { error: "Invalid redirect URL" }
  }
  const params = new URLSearchParams(url.hash.replace(/^#/, ""))
  const error = params.get("error") || url.searchParams.get("error")
  if (error) return { error }
  const state = params.get("state") ?? url.searchParams.get("state")
  if (state !== expectedState) return { error: "State mismatch" }
  const accessToken = params.get("access_token")
  if (!accessToken) return { error: "No access token" }
  return { accessToken }
}

export function createState(): string {
  const bytes = new Uint8Array(16)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")
}
