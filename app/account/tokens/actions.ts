"use server"

import { revalidatePath } from "next/cache"
import { reportAuthUnavailable } from "@/lib/auth/auth-unavailable"
import { AUTH_COMMAND_STATUS } from "@/lib/auth/contracts"
import type { CreatePersonalTokenResult, RevokePersonalTokenResult } from "@/lib/auth/personal-token"
import { isPersonalTokenAccount } from "@/lib/auth/personal-token-access"
import { createPersonalTokenCommands } from "@/lib/auth/personal-token-commands"
import { personalTokenStore } from "@/lib/auth/personal-token-server"
import { requireCurrentUser } from "@/lib/auth/server"

const { createToken, revokeToken } = createPersonalTokenCommands({
  requireCurrentUser,
  isAllowed: (email) => isPersonalTokenAccount(email),
  store: personalTokenStore,
  reportUnavailable: reportAuthUnavailable,
})

export async function createPersonalTokenAction(input: unknown): Promise<CreatePersonalTokenResult> {
  const result = await createToken(input)
  if (result.status === AUTH_COMMAND_STATUS.SUCCESS) revalidatePath("/account/tokens")
  return result
}

export async function revokePersonalTokenAction(id: unknown): Promise<RevokePersonalTokenResult> {
  const result = await revokeToken(id)
  if (result.status === AUTH_COMMAND_STATUS.SUCCESS) revalidatePath("/account/tokens")
  return result
}
