import { OAUTH_ERROR_CODE } from "./contracts"

export type GoogleOAuthStartResult =
  | { started: true; authorizationUrl: string }
  | { started: false; errorCode: typeof OAUTH_ERROR_CODE.PROVIDER_ERROR }

export interface GoogleOAuthAdapter {
  createAuthorizationUrl(callbackUrl: string): Promise<GoogleOAuthStartResult>
}

type SignInSocial = (input: {
  provider: "google"
  callbackURL: string
  errorCallbackURL: string
  disableRedirect: true
}) => Promise<unknown>

export const GOOGLE_AUTHORIZATION_ORIGIN = "https://accounts.google.com"

export function isGoogleAuthorizationUrl(value: unknown): value is string {
  if (typeof value !== "string") return false
  try {
    const url = new URL(value)
    return (
      url.origin === GOOGLE_AUTHORIZATION_ORIGIN &&
      url.username === "" &&
      url.password === "" &&
      url.searchParams.get("response_type") === "code" &&
      Boolean(url.searchParams.get("state"))
    )
  } catch {
    return false
  }
}

/**
 * Better Auth stores the OAuth state and PKCE verifier (cookie via `nextCookies`) and returns
 * Google's authorization URL. Both outcomes of Google's redirect come back to `callbackUrl`.
 */
export function createBetterAuthGoogleOAuthAdapter(signInSocial: SignInSocial): GoogleOAuthAdapter {
  return {
    async createAuthorizationUrl(callbackUrl) {
      let result: unknown
      try {
        result = await signInSocial({
          provider: "google",
          callbackURL: callbackUrl,
          errorCallbackURL: callbackUrl,
          disableRedirect: true,
        })
      } catch {
        return { started: false, errorCode: OAUTH_ERROR_CODE.PROVIDER_ERROR }
      }
      const url = typeof result === "object" && result !== null && "url" in result ? result.url : null
      return isGoogleAuthorizationUrl(url)
        ? { started: true, authorizationUrl: url }
        : { started: false, errorCode: OAUTH_ERROR_CODE.PROVIDER_ERROR }
    },
  }
}
