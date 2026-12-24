"use client"

import { Dashboard } from "@/components/dashboard/dashboard"
import { LandingPage } from "@/components/home/landing-page"
import { PublicLayout } from "@/components/layout/public-layout"
import { useAuthProjection } from "@/contexts"
import { AUTH_STATE_STATUS } from "@/lib/auth/contracts"

/** The dashboard of whoever has a session and the landing page of everyone else. `today` dates the example. */
export function Home({ today }: { today: string }) {
  const authState = useAuthProjection()

  if (authState.status === AUTH_STATE_STATUS.AUTHENTICATED) return <Dashboard />

  return (
    <PublicLayout>
      <LandingPage today={today} />
    </PublicLayout>
  )
}
