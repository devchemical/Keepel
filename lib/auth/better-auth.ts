import "server-only"

import { betterAuth } from "better-auth"
import { nextCookies } from "better-auth/next-js"
import { after } from "next/server"
import { getAuthPool } from "@/lib/db/pool"
import { sendEmail } from "@/lib/email/mailer"
import { reportAuthUnavailable } from "./auth-unavailable"
import { createKeepelAuthOptions } from "./better-auth-options"
import { AUTH_UNAVAILABLE_STAGE } from "./contracts"

const googleClientId = process.env.GOOGLE_CLIENT_ID
const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET

export const auth = betterAuth(
  createKeepelAuthOptions({
    database: getAuthPool(),
    baseURL: process.env.APP_BASE_URL,
    secret: process.env.BETTER_AUTH_SECRET,
    sendEmail,
    sendEmailLater(message) {
      after(async () => {
        try {
          await sendEmail(message)
        } catch {
          reportAuthUnavailable(AUTH_UNAVAILABLE_STAGE.EMAIL)
        }
      })
    },
    google:
      googleClientId && googleClientSecret ? { clientId: googleClientId, clientSecret: googleClientSecret } : null,
    production: process.env.NODE_ENV === "production",
    // Server actions and route handlers write the session cookie through next/headers.
    plugins: [nextCookies()],
  })
)
