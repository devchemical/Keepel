import type { ReactNode } from "react"
import { AuthSplit } from "@/components/auth/auth-view"
import { PublicLayout } from "@/components/layout/public-layout"

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <PublicLayout>
      <AuthSplit>{children}</AuthSplit>
    </PublicLayout>
  )
}
