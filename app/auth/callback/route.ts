/* eslint-disable no-console -- Callback failures need server-side diagnostics until centralized observability is added. */

import type { NextRequest } from "next/server"
import { NextResponse } from "next/server"
import { recordAnonymousAnalytics } from "@/lib/analytics/anonymous-analytics"
import { AUTH_INVALIDATION_SEARCH_PARAM } from "@/lib/auth/auth-invalidation"
import { OAUTH_ERROR_CODE } from "@/lib/auth/contracts"
import { createOAuthErrorRedirect, sanitizeInternalRedirect } from "@/lib/auth/redirects"
import { getCurrentUser } from "@/lib/auth/server"
import { resolveAppOrigin } from "@/lib/http/app-origin"

/**
 * Better Auth exchanges the provider code (Google) or the verification token (email) on its own
 * endpoints and then redirects here, with `error` on failure. This route confirms the resulting
 * session server-side before announcing it to other tabs.
 */
export interface AuthCallbackAdapter {
  hasSession(): Promise<boolean>
}

type AuthCallbackAdapterFactory = () => Promise<AuthCallbackAdapter>
type AuthCallbackSuccessRecorder = () => Promise<void>
type AppOriginResolver = (requestUrl: string) => string

export function createAuthCallbackHandler(
  createAdapter: AuthCallbackAdapterFactory,
  recordSuccess: AuthCallbackSuccessRecorder = async () => {},
  getAppOrigin: AppOriginResolver = resolveAppOrigin
) {
  return async function handleAuthCallback(request: NextRequest) {
    let appOrigin: string

    try {
      appOrigin = getAppOrigin(request.url)
    } catch (error) {
      console.error("Invalid application origin configuration:", error)
      return new NextResponse(null, { status: 500 })
    }

    try {
      const { searchParams } = new URL(request.url)
      const providerError = searchParams.get("error")
      const next = sanitizeInternalRedirect(searchParams.get("next"))

      if (providerError) {
        const errorCode =
          providerError === "access_denied" ? OAUTH_ERROR_CODE.CANCELLED : OAUTH_ERROR_CODE.PROVIDER_ERROR
        return NextResponse.redirect(createOAuthErrorRedirect(appOrigin, errorCode))
      }

      const adapter = await createAdapter()

      if (!(await adapter.hasSession())) {
        return NextResponse.redirect(createOAuthErrorRedirect(appOrigin, OAUTH_ERROR_CODE.PROVIDER_ERROR))
      }

      await recordSuccess()

      const destination = new URL(next, appOrigin)
      destination.searchParams.set(AUTH_INVALIDATION_SEARCH_PARAM, "1")

      return NextResponse.redirect(destination)
    } catch (error) {
      console.error("Auth callback error:", error)
      return NextResponse.redirect(createOAuthErrorRedirect(appOrigin, OAUTH_ERROR_CODE.UNEXPECTED))
    }
  }
}

export const GET = createAuthCallbackHandler(
  async () => ({
    async hasSession() {
      return (await getCurrentUser()) !== null
    },
  }),
  () => recordAnonymousAnalytics("auth_login_google_succeeded")
)
