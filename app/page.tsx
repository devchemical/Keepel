"use client"

import { useAuthProjection } from "@/contexts"
import { Dashboard } from "@/components/dashboard/dashboard"
import { LandingPage } from "@/components/home/LandingPage"
import { Layout } from "@/components/layout/Layout"
import { AUTH_STATE_STATUS } from "@/lib/auth/contracts"

export default function HomePage() {
  const authState = useAuthProjection()

  // The authenticated application shell frames the dashboard; only the anonymous landing uses the public layout.
  if (authState.status === AUTH_STATE_STATUS.AUTHENTICATED) return <Dashboard />

  return (
    <Layout showHeader={true}>
      <LandingPage />
    </Layout>
  )
}
