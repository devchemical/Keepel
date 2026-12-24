"use client"

/* eslint-disable no-console -- Error boundaries intentionally log render failures until centralized observability is added. */

import React from "react"
import { Button } from "@/components/ui/button"
import { PageFailure } from "@/components/ui/message"

interface ErrorBoundaryState {
  hasError: boolean
}

interface ErrorBoundaryProps {
  children: React.ReactNode
  fallback?: React.ReactNode
}

export class ContextErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props)
    this.state = { hasError: false }
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true }
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error("Context Error Boundary caught an error:", error, errorInfo)
  }

  render() {
    if (this.state.hasError) {
      return (
        this.props.fallback ?? (
          <main>
            <PageFailure
              title="No se pudo abrir Keepel"
              action={<Button onClick={() => window.location.reload()}>Recargar página</Button>}
            >
              Recarga la página. Si sigue igual, espera unos minutos.
            </PageFailure>
          </main>
        )
      )
    }

    return this.props.children
  }
}
