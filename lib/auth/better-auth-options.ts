import bcrypt from "bcryptjs"
import type { BetterAuthOptions } from "better-auth"
import { hashPassword, verifyPassword } from "better-auth/crypto"
import type { OutgoingEmail } from "@/lib/email/mailer"

/** Supabase Auth stored bcrypt hashes; they keep working until the user's next password change. */
export function verifyStoredPassword({ hash, password }: { hash: string; password: string }) {
  return /^\$2[aby]\$/.test(hash) ? bcrypt.compare(password, hash) : verifyPassword({ hash, password })
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`)
}

export function verificationEmail(name: string, email: string, url: string): OutgoingEmail {
  const safeName = escapeHtml(name)
  return {
    to: email,
    subject: "Confirma tu email en Keepel",
    text: `Hola ${name},\n\nConfirma tu email para activar tu cuenta de Keepel:\n${url}\n\nSi no has creado una cuenta, ignora este mensaje.`,
    html: `<p>Hola ${safeName},</p><p>Confirma tu email para activar tu cuenta de Keepel:</p><p><a href="${escapeHtml(url)}">Confirmar email</a></p><p>Si no has creado una cuenta, ignora este mensaje.</p>`,
  }
}

interface KeepelAuthDependencies {
  database: BetterAuthOptions["database"]
  baseURL: string | undefined
  secret: string | undefined
  sendEmail(message: OutgoingEmail): Promise<void>
  google?: { clientId: string; clientSecret: string } | null
  production: boolean
  plugins?: BetterAuthOptions["plugins"]
}

/** Keepel's Better Auth policy, shared by the server instance and the auth integration tests. */
export function createKeepelAuthOptions({
  database,
  baseURL,
  secret,
  sendEmail,
  google,
  production,
  plugins = [],
}: KeepelAuthDependencies) {
  return {
    appName: "Keepel",
    baseURL,
    secret,
    database,
    advanced: {
      cookiePrefix: "keepel",
      useSecureCookies: production,
      // Account ids stay UUIDs: application rows reference auth."user"(id) as uuid.
      database: { generateId: "uuid" },
    },
    session: {
      expiresIn: 60 * 60 * 24 * 30,
      updateAge: 60 * 60 * 24,
    },
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 6,
      requireEmailVerification: true,
      autoSignIn: false,
      password: { hash: hashPassword, verify: verifyStoredPassword },
    },
    emailVerification: {
      sendOnSignUp: true,
      autoSignInAfterVerification: true,
      async sendVerificationEmail({ user, url }) {
        await sendEmail(verificationEmail(user.name, user.email, url))
      },
    },
    socialProviders: google ? { google: { ...google, prompt: "select_account" } } : {},
    account: {
      // Google verifies email ownership, so its identity joins an existing account with that email.
      accountLinking: { enabled: true, trustedProviders: ["google"] },
    },
    // Failures before Keepel's callback can run (for example an invalid OAuth state) use Keepel's
    // error page, which shows only stable messages.
    onAPIError: { errorURL: baseURL ? new URL("/auth/error", baseURL).toString() : "/auth/error" },
    // Defense in depth for the few public endpoints; login and sign-up keep the Upstash limits.
    rateLimit: { enabled: production, window: 60, max: 30 },
    plugins,
  } satisfies BetterAuthOptions
}
