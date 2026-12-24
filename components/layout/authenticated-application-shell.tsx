"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useLayoutEffect, useRef, useSyncExternalStore, type CSSProperties, type ReactNode } from "react"
import { Car, Cookie, House, KeyRound, LogOut, Plus, Shield, User } from "lucide-react"
import { LogoutControl } from "@/components/auth/logout-control"
import { AddMaintenanceProvider, useAddMaintenance } from "@/components/maintenance/add-maintenance"
import { usePrivacyConsent } from "@/components/privacy/consent-provider"
import { Button } from "@/components/ui/button"
import { ContextErrorBoundary } from "@/components/ui/context-error-boundary"
import { Logo } from "@/components/ui/logo"
import { PageFailure } from "@/components/ui/message"
import { Menu, MenuChoice, MenuItem, MenuLabel, MenuLink, MenuSeparator } from "@/components/ui/menu"
import { fixedInTransitions } from "@/components/ui/transition"
import { useAuthProjection } from "@/contexts"
import { AUTH_STATE_STATUS, type CurrentUser } from "@/lib/auth/contracts"
import { applyDocumentTheme, readDocumentTheme, subscribeToDocumentTheme } from "@/lib/theme/document-theme"
import { THEMES, type Theme } from "@/lib/theme/theme"
import styles from "./authenticated-application-shell.module.css"

const PRIVACY_PATH = "/privacidad"
const ACCOUNT_PATH = "/account"
const TOKENS_PATH = `${ACCOUNT_PATH}/tokens`

const NAVIGATION = [
  { href: "/", label: "Inicio", icon: House },
  { href: "/vehicles", label: "Vehículos", icon: Car },
] as const

/**
 * Presentation membership only: the proxy and every private server operation still authenticate on their own.
 * `/privacidad` is public and joins the shell only while the visitor is authenticated.
 */
export function isShellPath(pathname: string) {
  return (
    pathname === "/" || pathname === PRIVACY_PATH || isWithin(pathname, "/vehicles") || isWithin(pathname, ACCOUNT_PATH)
  )
}

function isWithin(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`)
}

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : isWithin(pathname, href)
}

/** Drawn twice, in the top bar and in the floating one. The style sheet shows only the one that fits the window. */
function NavigationLinks({ className, style }: { className: string; style?: CSSProperties }) {
  const pathname = usePathname()
  return (
    <nav aria-label="Navegación principal" className={className} style={style}>
      {NAVIGATION.map(({ href, label, icon: Icon }) => (
        <Link key={href} href={href} prefetch aria-current={isActive(pathname, href) ? "page" : undefined}>
          <Icon aria-hidden="true" />
          {label}
        </Link>
      ))}
    </nav>
  )
}

const THEME_LABELS: Record<Theme, string> = { system: "Según el sistema", light: "Claro", dark: "Oscuro" }
const THEME_OPTIONS = THEMES.map((value) => ({ value, label: THEME_LABELS[value] }))

interface AccountProps {
  user: CurrentUser
  /** Whether the server lets this account have personal tokens. */
  hasPersonalTokens: boolean
}

function AccountMenu({ user, hasPersonalTokens }: AccountProps) {
  const pathname = usePathname()
  const { openPreferences } = usePrivacyConsent()
  const triggerRef = useRef<HTMLButtonElement>(null)
  const theme = useSyncExternalStore<Theme>(subscribeToDocumentTheme, readDocumentTheme, () => "system")

  return (
    <Menu
      trigger={
        <Button ref={triggerRef} variant="quiet" className={styles.account}>
          <User aria-hidden="true" />
          <span className="sr-only">Cuenta de </span>
          <span className={styles.accountName}>{user.displayName.split(" ")[0]}</span>
        </Button>
      }
    >
      <MenuLabel className={styles.identity}>
        <span>Hola, {user.displayName}</span>
        {user.email && <span className={styles.email}>{user.email}</span>}
      </MenuLabel>
      <MenuSeparator />
      <MenuChoice label="Tema" value={theme} options={THEME_OPTIONS} onValueChange={applyDocumentTheme} />
      <MenuSeparator />
      {hasPersonalTokens && (
        <MenuLink href={TOKENS_PATH} aria-current={pathname === TOKENS_PATH ? "page" : undefined}>
          <KeyRound aria-hidden="true" />
          Tokens de acceso
        </MenuLink>
      )}
      <MenuLink href={PRIVACY_PATH} aria-current={pathname === PRIVACY_PATH ? "page" : undefined}>
        <Shield aria-hidden="true" />
        Privacidad
      </MenuLink>
      <MenuItem onClick={() => openPreferences(triggerRef.current)}>
        <Cookie aria-hidden="true" />
        Configurar cookies
      </MenuItem>
      <LogoutControl>
        {({ isPending }) => (
          <MenuItem type="submit" keepOpen disabled={isPending}>
            <LogOut aria-hidden="true" />
            {isPending ? "Cerrando sesión…" : "Cerrar sesión"}
          </MenuItem>
        )}
      </LogoutControl>
    </Menu>
  )
}

/** On a phone, navigation and the most common action stay within reach of the thumb. */
function FloatingBar() {
  const addMaintenance = useAddMaintenance()
  return (
    <div className={styles.floatingBar}>
      <NavigationLinks className={styles.floatingLinks} style={fixedInTransitions("floating-links")} />
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => addMaintenance()}
        className={styles.add}
        style={fixedInTransitions("floating-add")}
      >
        <Plus aria-hidden="true" />
        <span className="sr-only">Añadir mantenimiento</span>
      </button>
    </div>
  )
}

function AuthenticatedApplicationShell({ children, ...account }: AccountProps & { children: ReactNode }) {
  const pathname = usePathname()
  const previousPathnameRef = useRef(pathname)

  // Each destination starts at the top; the shell itself never remounts, so nothing else would reset it. In the same
  // step as the new view, so that a view transition draws it where it will be.
  useLayoutEffect(() => {
    if (previousPathnameRef.current === pathname) return
    previousPathnameRef.current = pathname
    window.scrollTo(0, 0)
  }, [pathname])

  return (
    <AddMaintenanceProvider>
      <header className={styles.topBar} style={fixedInTransitions("top-bar")}>
        <Link href="/" className={styles.home}>
          <Logo width={36} />
          Keepel
        </Link>
        <NavigationLinks className={styles.topLinks} />
        <AccountMenu {...account} />
      </header>
      <main id="main-content" className={styles.main}>
        {children}
      </main>
      <FloatingBar />
    </AddMaintenanceProvider>
  )
}

/**
 * Wraps authenticated product views and authenticated Privacy in one persistent shell. Every other route, and any
 * route once the projection becomes anonymous, renders its own layout unchanged.
 */
export function AuthenticatedApplicationBoundary({
  hasPersonalTokens,
  children,
}: Pick<AccountProps, "hasPersonalTokens"> & { children: ReactNode }) {
  const pathname = usePathname()
  const authState = useAuthProjection()

  if (authState.status !== AUTH_STATE_STATUS.AUTHENTICATED || !isShellPath(pathname)) {
    return children
  }

  return (
    <AuthenticatedApplicationShell user={authState.user} hasPersonalTokens={hasPersonalTokens}>
      <ContextErrorBoundary
        key={pathname}
        fallback={
          <PageFailure
            title="No se pudo cargar esta vista"
            action={<Button onClick={() => window.location.reload()}>Recargar página</Button>}
          >
            La navegación sigue disponible. Recarga la página para volver a intentarlo.
          </PageFailure>
        }
      >
        {children}
      </ContextErrorBoundary>
    </AuthenticatedApplicationShell>
  )
}
