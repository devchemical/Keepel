// First: it declares the order of the cascade layers, which any CSS Module loaded before would fix instead (ADR 0006).
import "./globals.css"
import type React from "react"
import type { Metadata } from "next"
import { Mona_Sans } from "next/font/google"
import { cookies } from "next/headers"
import { AppProviders } from "@/contexts/AppProviders"
import { getAuthState } from "@/lib/auth/server"
import { readPrivacyConsent } from "@/lib/privacy/server"
import { parseTheme, THEME_COOKIE_NAME, themeAttribute, themeBarColor } from "@/lib/theme/theme"

const monaSans = Mona_Sans({
  variable: "--font-mona-sans",
  subsets: ["latin"],
  axes: ["wdth"],
})

export const metadata: Metadata = {
  title: "Keepel - Gestión de Mantenimiento Automotriz",
  description: "Gestiona el mantenimiento de todos tus vehículos desde una sola plataforma",
  generator: "Next.js",
  keywords: ["vehículos", "mantenimiento", "carros", "mecánica", "servicio", "gestión"],
  authors: [{ name: "Keepel Team" }],
  creator: "Keepel",
  publisher: "Keepel",
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  metadataBase: new URL("https://keepel.chemicaldev.com"),
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "es_ES",
    url: "https://keepel.chemicaldev.com",
    title: "Keepel - Gestión de Mantenimiento Automotriz",
    description: "Gestiona el mantenimiento de todos tus vehículos desde una sola plataforma",
    siteName: "Keepel",
    images: [
      {
        url: "/logo_keepel_grueso.svg",
        width: 444,
        height: 345,
        alt: "Keepel Logo",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Keepel - Gestión de Mantenimiento Automotriz",
    description: "Gestiona el mantenimiento de todos tus vehículos desde una sola plataforma",
    images: ["/logo_keepel_grueso.svg"],
  },
  verification: {
    google: "google-site-verification-token",
  },
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  const [initialAuthState, initialPrivacyConsent, cookieStore] = await Promise.all([
    getAuthState(),
    readPrivacyConsent(),
    cookies(),
  ])
  const theme = parseTheme(cookieStore.get(THEME_COOKIE_NAME)?.value)

  return (
    <html lang="es" data-theme={themeAttribute(theme)} className={monaSans.variable}>
      <head>
        <meta name="theme-color" content={themeBarColor(theme, "dark")} media="(prefers-color-scheme: dark)" />
        <meta name="theme-color" content={themeBarColor(theme, "light")} media="(prefers-color-scheme: light)" />
        <meta name="viewport" content="width=device-width, initial-scale=1, minimum-scale=1, shrink-to-fit=no" />
        <link rel="icon" type="image/svg+xml" href="/logo_keepel_grueso.svg" />
      </head>
      <body suppressHydrationWarning={true}>
        <AppProviders initialAuthState={initialAuthState} initialPrivacyConsent={initialPrivacyConsent}>
          {children}
        </AppProviders>
      </body>
    </html>
  )
}
