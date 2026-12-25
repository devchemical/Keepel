"use client"

import { useCallback } from "react"
import { useRouter } from "next/navigation"
import { useAuthCommandRecovery } from "@/hooks"
import { AUTH_COMMAND_STATUS, AUTH_ERROR_CODE, type AuthCommandResult } from "@/lib/auth/contracts"

/** Runs a command of the tokens page. The answer is `null` when the session has ended and the login page is on its way. */
export function useTokenCommand() {
  const recoverSession = useAuthCommandRecovery()
  const router = useRouter()

  return useCallback(
    async <Data>(command: () => Promise<AuthCommandResult<Data>>): Promise<AuthCommandResult<Data> | null> => {
      try {
        const result = await command()
        return recoverSession(result) ? null : result
      } catch {
        // The proxy answers an ended session with a redirect, which breaks a server action. The refresh follows it.
        router.refresh()
        return { status: AUTH_COMMAND_STATUS.ERROR, error: { code: AUTH_ERROR_CODE.UNEXPECTED } }
      }
    },
    [recoverSession, router]
  )
}
