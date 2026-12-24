import type { Metadata } from "next"
import { notFound, redirect } from "next/navigation"
import { PersonalTokensScreen } from "@/components/account/personal-tokens-screen"
import { isPersonalTokenAccount } from "@/lib/auth/personal-token-access"
import { personalTokenStore } from "@/lib/auth/personal-token-server"
import { getCurrentUser } from "@/lib/auth/server"

export const dynamic = "force-dynamic"
export const metadata: Metadata = { title: "Tokens de acceso - Keepel" }

export default async function PersonalTokensPage() {
  const user = await getCurrentUser().catch(() => null)
  if (!user) redirect("/auth/login")
  if (!isPersonalTokenAccount(user.email)) notFound()
  return <PersonalTokensScreen tokens={await personalTokenStore.list(user.id)} />
}
