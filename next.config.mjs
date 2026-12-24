import { getRequiredConsentSigningSecret } from "./lib/privacy/config.mjs"
import { validateRateLimitEnvironment } from "./lib/config/rate-limit-environment.mjs"
import { validateServerEnvironment } from "./lib/config/server-environment.mjs"

getRequiredConsentSigningSecret()
validateRateLimitEnvironment()
validateServerEnvironment()

/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    unoptimized: true,
  },
  poweredByHeader: false,
  // On a phone the floating bar takes both bottom corners, and the account menu the top right one.
  devIndicators: { position: "top-left" },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          {
            key: "Strict-Transport-Security",
            value: "max-age=31536000; includeSubDomains",
          },
        ],
      },
    ]
  },
  // Navigations run React's <ViewTransition>. It does not change the version of React that Next.js uses.
  experimental: { viewTransition: true },
  // Empty turbopack config to silence the Turbopack warning
  turbopack: {},
}

export default nextConfig
