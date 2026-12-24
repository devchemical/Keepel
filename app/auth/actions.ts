"use server"

import { revalidatePath } from "next/cache"
import { headers } from "next/headers"
import { recordAnonymousAnalytics } from "@/lib/analytics/anonymous-analytics"
import {
  AUTH_COMMAND_STATUS,
  AUTH_UNAVAILABLE_STAGE,
  SIGN_UP_RATE_LIMIT_SCOPE,
  SIGN_UP_STATUS,
  type SignUpResult,
} from "@/lib/auth/contracts"
import { createPasswordLoginCommand, type PasswordLoginResult } from "@/lib/auth/password-login"
import {
  createPasswordResetCommand,
  createResetLinkCommand,
  type PasswordResetResult,
  type ResetLinkResult,
} from "@/lib/auth/password-recovery"
import { reportAuthUnavailable } from "@/lib/auth/auth-unavailable"
import { createTemporarilyUnavailableError } from "@/lib/auth/temporarily-unavailable"
import { createLogoutCommand, type LogoutResult } from "@/lib/auth/logout"
import { getCurrentUser, requireCurrentUser } from "@/lib/auth/server"
import { createSignupCommand } from "@/lib/auth/signup"
import { auth } from "@/lib/auth/better-auth"
import { createBetterAuthLogoutAdapter } from "@/lib/auth/better-auth-logout-adapter"
import { createBetterAuthPasswordLoginAdapter } from "@/lib/auth/better-auth-password-login-adapter"
import { createBetterAuthPasswordRecoveryAdapter } from "@/lib/auth/better-auth-password-recovery-adapter"
import { createBetterAuthSignupAdapter } from "@/lib/auth/better-auth-signup-adapter"
import { loginRateLimiter, resetLinkRateLimiter, resetPasswordRateLimiter, signupRateLimiter } from "@/lib/ratelimit"
import { readClientIp } from "@/lib/security/client-ip"
import { createRateLimitIdentifier } from "@/lib/security/rate-limit-identifier"
import { resolveAppOrigin } from "@/lib/http/app-origin"

const passwordLogin = createPasswordLoginCommand({
  authAdapter: createBetterAuthPasswordLoginAdapter(async (body) =>
    auth.api.signInEmail({ body, headers: await headers() })
  ),
  rateLimitAdapter: {
    async isAllowed({ email, clientIp }) {
      const [emailLimit, ipLimit] = await Promise.all([
        loginRateLimiter.limit(createRateLimitIdentifier("login-email", email)),
        loginRateLimiter.limit(createRateLimitIdentifier("login-ip", clientIp)),
      ])

      return emailLimit.success && ipLimit.success
    },
  },
  reportUnavailable: reportAuthUnavailable,
})

const logout = createLogoutCommand({
  authAdapter: createBetterAuthLogoutAdapter(async () => auth.api.signOut({ headers: await headers() })),
  requireCurrentUser,
})

const signup = createSignupCommand({
  authAdapter: createBetterAuthSignupAdapter(async (body) => auth.api.signUpEmail({ body, headers: await headers() })),
  rateLimitAdapter: {
    async isAllowed({ email, clientIp }) {
      const ipLimit = await signupRateLimiter.limit(createRateLimitIdentifier("signup-ip", clientIp))

      if (!ipLimit.success) {
        return {
          allowed: false,
          scope: SIGN_UP_RATE_LIMIT_SCOPE.IP,
          remaining: ipLimit.remaining,
          limit: ipLimit.limit,
          reset: ipLimit.reset,
        }
      }

      const emailLimit = await signupRateLimiter.limit(createRateLimitIdentifier("signup-email", email))

      return emailLimit.success
        ? { allowed: true }
        : {
            allowed: false,
            scope: SIGN_UP_RATE_LIMIT_SCOPE.EMAIL,
            remaining: emailLimit.remaining,
            limit: emailLimit.limit,
            reset: emailLimit.reset,
          }
    },
  },
  reportUnavailable: reportAuthUnavailable,
})

const passwordRecoveryAdapter = createBetterAuthPasswordRecoveryAdapter({
  requestPasswordReset: (body) => auth.api.requestPasswordReset({ body }),
  resetPassword: (body) => auth.api.resetPassword({ body }),
})

const sendResetLink = createResetLinkCommand({
  authAdapter: passwordRecoveryAdapter,
  rateLimitAdapter: {
    // The IP goes first: a blocked one cannot spend the attempts of someone else's email.
    async isAllowed({ email, clientIp }) {
      const ipLimit = await resetLinkRateLimiter.limit(createRateLimitIdentifier("reset-link-ip", clientIp))
      if (!ipLimit.success) return false
      return (await resetLinkRateLimiter.limit(createRateLimitIdentifier("reset-link-email", email))).success
    },
  },
  reportUnavailable: reportAuthUnavailable,
})

const resetPassword = createPasswordResetCommand({
  authAdapter: passwordRecoveryAdapter,
  rateLimitAdapter: {
    async isAllowed({ clientIp }) {
      return (await resetPasswordRateLimiter.limit(createRateLimitIdentifier("reset-password-ip", clientIp))).success
    },
  },
  reportUnavailable: reportAuthUnavailable,
})

export async function loginAction(
  _previousResult: PasswordLoginResult | null,
  formData: FormData
): Promise<PasswordLoginResult> {
  try {
    const headersList = await headers()

    const result = await passwordLogin({
      email: formData.get("email"),
      password: formData.get("password"),
      clientIp: readClientIp(headersList),
      redirectTo: formData.get("redirectTo"),
    })

    if (result.status === AUTH_COMMAND_STATUS.SUCCESS) {
      await recordAnonymousAnalytics("auth_login_email_succeeded")
    }

    return result
  } catch {
    return {
      status: AUTH_COMMAND_STATUS.ERROR,
      error: createTemporarilyUnavailableError(AUTH_UNAVAILABLE_STAGE.ACTION, reportAuthUnavailable),
    }
  }
}

export async function logoutAction(_previousResult: LogoutResult | null, _formData: FormData): Promise<LogoutResult> {
  const result = await logout()

  if (result.status === AUTH_COMMAND_STATUS.SUCCESS) {
    await recordAnonymousAnalytics("auth_logout_succeeded")
    revalidatePath("/", "layout")
  }

  return result
}

export async function signupAction(_previousResult: SignUpResult | null, formData: FormData): Promise<SignUpResult> {
  try {
    const currentUser = await getCurrentUser()

    if (currentUser) {
      return { status: SIGN_UP_STATUS.AUTHENTICATED, user: currentUser }
    }

    const headersList = await headers()

    return await signup({
      email: formData.get("email"),
      password: formData.get("password"),
      confirmPassword: formData.get("confirmPassword"),
      fullName: formData.get("fullName"),
      clientIp: readClientIp(headersList),
      // The verification link signs the user in and returns through the shared callback.
      emailRedirectTo: new URL(
        "/auth/callback?next=%2Fvehicles",
        resolveAppOrigin("http://localhost:3000/")
      ).toString(),
    })
  } catch {
    return {
      status: SIGN_UP_STATUS.ERROR,
      error: createTemporarilyUnavailableError(AUTH_UNAVAILABLE_STAGE.ACTION, reportAuthUnavailable),
    }
  }
}

export async function sendResetLinkAction(formData: FormData): Promise<ResetLinkResult> {
  try {
    return await sendResetLink({ email: formData.get("email"), clientIp: readClientIp(await headers()) })
  } catch {
    return {
      status: AUTH_COMMAND_STATUS.ERROR,
      error: createTemporarilyUnavailableError(AUTH_UNAVAILABLE_STAGE.ACTION, reportAuthUnavailable),
    }
  }
}

export async function resetPasswordAction(formData: FormData): Promise<PasswordResetResult> {
  try {
    return await resetPassword({
      token: formData.get("token"),
      password: formData.get("password"),
      confirmPassword: formData.get("confirmPassword"),
      clientIp: readClientIp(await headers()),
    })
  } catch {
    return {
      status: AUTH_COMMAND_STATUS.ERROR,
      error: createTemporarilyUnavailableError(AUTH_UNAVAILABLE_STAGE.ACTION, reportAuthUnavailable),
    }
  }
}
