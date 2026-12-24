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

/** How long a reset link works; its message and its page say so. */
const RESET_LINK_SECONDS = 60 * 60

export function resetPasswordEmail(name: string, email: string, url: string): OutgoingEmail {
  const reason = "Has pedido cambiar tu contraseña de Keepel. El enlace sirve una sola vez y caduca en una hora."
  const otherwise = "Si no lo has pedido, ignora este mensaje: tu contraseña no ha cambiado."
  return {
    to: email,
    subject: "Cambia tu contraseña de Keepel",
    text: `Hola ${name},\n\n${reason}\n${url}\n\n${otherwise}`,
    html: `<p>Hola ${escapeHtml(name)},</p><p>${reason}</p><p><a href="${escapeHtml(url)}">Elegir una contraseña nueva</a></p><p>${otherwise}</p>`,
  }
}

interface KeepelAuthDependencies {
  database: BetterAuthOptions["database"]
  baseURL: string | undefined
  secret: string | undefined
  sendEmail(message: OutgoingEmail): Promise<void>
  /** Sends without making the answer wait, so its timing never tells whether there was someone to write to. */
  sendEmailLater(message: OutgoingEmail): void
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
  sendEmailLater,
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
      resetPasswordTokenExpiresIn: RESET_LINK_SECONDS,
      // Whoever knew the old password is out.
      revokeSessionsOnPasswordReset: true,
      async sendResetPassword({ user, url, token }) {
        // Straight to Keepel's page: Better Auth's own redirect endpoint stays closed.
        const link = new URL("/auth/reset-password", url)
        link.searchParams.set("token", token)
        sendEmailLater(resetPasswordEmail(user.name, user.email, link.toString()))
      },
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
