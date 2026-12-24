"use client"

import React, { useEffect } from "react"
import { Toaster } from "sonner"
import { AuthProjectionProvider, AuthProjectionSynchronization } from "./AuthProjectionContext"
import { DataProvider } from "./DataContext"
import { DataApiProvider } from "./DataApiContext"
import { ConsentProvider } from "@/components/privacy/consent-provider"
import { ContextErrorBoundary } from "@/components/ui/context-error-boundary"
import { AuthenticatedApplicationBoundary } from "@/components/layout/authenticated-application-shell"
import { keepInputDuringCaptures } from "@/lib/ui/capture-input"
import type { AuthState } from "@/lib/auth/contracts"
import type { PrivacyConsentState } from "@/lib/privacy/consent"

/** Sonner brings two fixed themes and its own font; the tokens already follow the theme in use. */
const TOAST_STYLE = {
  fontFamily: "var(--font-text)",
  "--normal-bg": "var(--toast)",
  "--normal-text": "var(--on-toast)",
  "--normal-border": "var(--toast)",
} as React.CSSProperties

/** Above the floating bar of a phone, when there is one. */
const TOAST_OFFSET = { bottom: "calc(var(--floating-bar-space, 0rem) + 1rem)" }

interface AppProvidersProps {
  children: React.ReactNode
  initialAuthState: AuthState
  initialPrivacyConsent: PrivacyConsentState
  hasPersonalTokens: boolean
}

export function AppProviders({
  children,
  initialAuthState,
  initialPrivacyConsent,
  hasPersonalTokens,
}: AppProvidersProps) {
  useEffect(() => keepInputDuringCaptures(document), [])

  return (
    <ContextErrorBoundary>
      <ConsentProvider initialConsent={initialPrivacyConsent}>
        <AuthProjectionProvider initialState={initialAuthState}>
          <AuthProjectionSynchronization>
            <DataApiProvider>
              <DataProvider>
                <AuthenticatedApplicationBoundary hasPersonalTokens={hasPersonalTokens}>
                  {children}
                </AuthenticatedApplicationBoundary>
                <Toaster
                  containerAriaLabel="Avisos"
                  style={TOAST_STYLE}
                  offset={TOAST_OFFSET}
                  mobileOffset={TOAST_OFFSET}
                />
              </DataProvider>
            </DataApiProvider>
          </AuthProjectionSynchronization>
        </AuthProjectionProvider>
      </ConsentProvider>
    </ContextErrorBoundary>
  )
}
