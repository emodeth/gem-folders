import {
  buildGoogleAuthUrl,
  createState,
  GOOGLE_WEB_AUTH_NOT_CONFIGURED,
  parseAuthRedirect
} from "./webAuthFlow"

const EDGE_REDIRECT = "https://abcdefghijklmnop.chromiumapp.org/"
const FIREFOX_REDIRECT = "https://0123456789abcdef.extensions.allizom.org/"

describe("buildGoogleAuthUrl", () => {
  it("builds an implicit-flow URL with email and profile scopes", () => {
    const url = new URL(
      buildGoogleAuthUrl({
        clientId: "web-client.apps.googleusercontent.com",
        redirectUri: EDGE_REDIRECT,
        state: "abc123"
      })
    )
    expect(`${url.origin}${url.pathname}`).toBe(
      "https://accounts.google.com/o/oauth2/v2/auth"
    )
    expect(Object.fromEntries(url.searchParams)).toEqual({
      client_id: "web-client.apps.googleusercontent.com",
      response_type: "token",
      redirect_uri: EDGE_REDIRECT,
      scope: "email profile",
      state: "abc123",
      prompt: "select_account",
      include_granted_scopes: "true"
    })
  })

  it("passes the Firefox redirect URL through unchanged", () => {
    const url = new URL(
      buildGoogleAuthUrl({
        clientId: "id",
        redirectUri: FIREFOX_REDIRECT,
        state: "s"
      })
    )
    expect(url.searchParams.get("redirect_uri")).toBe(FIREFOX_REDIRECT)
  })

  it("refuses to build without a client id", () => {
    expect(() =>
      buildGoogleAuthUrl({ clientId: "", redirectUri: EDGE_REDIRECT, state: "s" })
    ).toThrow(GOOGLE_WEB_AUTH_NOT_CONFIGURED)
  })
})

describe("parseAuthRedirect", () => {
  it("reads the access token from the fragment", () => {
    expect(
      parseAuthRedirect(
        `${EDGE_REDIRECT}#state=s1&access_token=ya29.token&token_type=Bearer&expires_in=3599`,
        "s1"
      )
    ).toEqual({ accessToken: "ya29.token" })
  })

  it("rejects a state mismatch", () => {
    expect(
      parseAuthRedirect(`${EDGE_REDIRECT}#state=other&access_token=t`, "s1")
    ).toEqual({ error: "State mismatch" })
  })

  it("returns Google errors from the fragment or the query", () => {
    expect(
      parseAuthRedirect(`${FIREFOX_REDIRECT}#error=access_denied&state=s1`, "s1")
    ).toEqual({ error: "access_denied" })
    expect(
      parseAuthRedirect(`${FIREFOX_REDIRECT}?error=access_denied`, "s1")
    ).toEqual({ error: "access_denied" })
  })

  it("handles missing or invalid redirects", () => {
    expect(parseAuthRedirect(undefined, "s1")).toEqual({
      error: "No redirect URL"
    })
    expect(parseAuthRedirect("not a url", "s1")).toEqual({
      error: "Invalid redirect URL"
    })
    expect(parseAuthRedirect(`${EDGE_REDIRECT}#state=s1`, "s1")).toEqual({
      error: "No access token"
    })
  })
})

describe("createState", () => {
  it("returns a random 32-character hex string", () => {
    const a = createState()
    expect(a).toMatch(/^[0-9a-f]{32}$/)
    expect(createState()).not.toBe(a)
  })
})
