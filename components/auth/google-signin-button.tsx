"use client"

import { useEffect, useState } from "react"
import { LoaderCircle } from "lucide-react"
import { buttonClassName } from "@/components/ui/button"
import { GoogleMark } from "@/components/ui/icons"
import { sanitizeInternalRedirect } from "@/lib/auth/redirects"

interface GoogleSignInButtonProps {
  redirectTo?: string
}

export function GoogleSignInButton({ redirectTo = "/" }: GoogleSignInButtonProps) {
  const [isLoading, setIsLoading] = useState(false)
  const searchParams = new URLSearchParams({ redirectTo: sanitizeInternalRedirect(redirectTo) })
  const initiationUrl = `/auth/google?${searchParams.toString()}`

  useEffect(() => {
    // A back/forward cache restore keeps the clicked state; the redirect is no longer in progress.
    const resetLoading = () => setIsLoading(false)
    window.addEventListener("pageshow", resetLoading)
    return () => window.removeEventListener("pageshow", resetLoading)
  }, [])

  const handleGoogleSignIn = () => {
    setIsLoading(true)
  }

  return (
    <a
      href={initiationUrl}
      onClick={handleGoogleSignIn}
      aria-busy={isLoading}
      className={buttonClassName({ variant: "secondary" })}
    >
      {isLoading ? <LoaderCircle aria-hidden="true" /> : <GoogleMark />}
      Continuar con Google
    </a>
  )
}
