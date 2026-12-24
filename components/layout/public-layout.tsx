"use client"

import type { ReactNode } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { isShellPath } from "@/components/layout/authenticated-application-shell"
import { PrivacySettingsTrigger } from "@/components/privacy/privacy-settings-trigger"
import { ButtonLink } from "@/components/ui/button"
import { Logo } from "@/components/ui/logo"
import { fixedInTransitions } from "@/components/ui/transition"
import { useAuthProjection } from "@/contexts"
import { AUTH_STATE_STATUS } from "@/lib/auth/contracts"
import styles from "./public-layout.module.css"

/** The frame of every page outside the authenticated shell. Inside it, the shell already is the frame. */
export function PublicLayout({ children }: { children: ReactNode }) {
  const isAuthenticated = useAuthProjection().status === AUTH_STATE_STATUS.AUTHENTICATED
  const pathname = usePathname()

  if (isAuthenticated && isShellPath(pathname)) return children

  return (
    <div className={styles.page}>
      <header className={styles.topBar} style={fixedInTransitions("top-bar")}>
        <Link href="/" className={styles.home}>
          <Logo width={36} />
          Keepel
        </Link>
        <Access isAuthenticated={isAuthenticated} pathname={pathname} />
      </header>
      <main id="main-content" className={styles.main}>
        {children}
      </main>
      <footer className={styles.footer}>
        <p>© 2026 Keepel</p>
        <nav aria-label="Privacidad">
          <ButtonLink variant="quiet" size="small" href="/privacidad">
            Privacidad y cookies
          </ButtonLink>
          <PrivacySettingsTrigger variant="quiet" size="small">
            Configurar cookies
          </PrivacySettingsTrigger>
        </nav>
      </footer>
    </div>
  )
}

function Access({ isAuthenticated, pathname }: { isAuthenticated: boolean; pathname: string }) {
  if (isAuthenticated) {
    return (
      <ButtonLink variant="quiet" href="/">
        Ir a inicio
      </ButtonLink>
    )
  }
  // The pages to get in already offer both ways.
  if (pathname.startsWith("/auth/")) return null
  return (
    <div className={styles.actions}>
      <ButtonLink variant="quiet" href="/auth/login">
        Entrar
      </ButtonLink>
      <ButtonLink variant="secondary" href="/auth/signup">
        Crear cuenta
      </ButtonLink>
    </div>
  )
}
