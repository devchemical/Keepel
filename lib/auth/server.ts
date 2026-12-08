import "server-only"

import { cache } from "react"
import { headers } from "next/headers"
import { auth } from "./better-auth"
import { mapBetterAuthSession } from "./better-auth-session-adapter"
import { createAuthServerApi, type AuthServerAdapter } from "./server-boundary"

const getUser = cache(async () => {
  return mapBetterAuthSession(await auth.api.getSession({ headers: await headers() }))
}) satisfies AuthServerAdapter["getUser"]

const authServerApi = createAuthServerApi({ getUser })

export const { getAuthState, getCurrentUser, requireCurrentUser } = authServerApi
