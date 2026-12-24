"use client"

import { RotateCw } from "lucide-react"
import { useData } from "@/contexts"
import { Button } from "@/components/ui/button"
import { Notice } from "@/components/ui/notice"
import { OperationRecovery } from "./operation-recovery"
import styles from "./data-recovery.module.css"

/** At the top of a view: operations without an answer and a load that failed. Nothing when all is well. */
export function DataRecovery() {
  const { loadError, refreshAll, isLoading } = useData()
  return (
    <div className={styles.recovery}>
      <OperationRecovery />
      {loadError && (
        <Notice tone="danger" className={styles.retry}>
          <p role="alert">{loadError}</p>
          <Button variant="secondary" disabled={isLoading} onClick={() => void refreshAll()}>
            Reintentar carga
          </Button>
        </Notice>
      )}
    </div>
  )
}

/** At the end of a view, to bring what changed on another device. */
export function RefreshData() {
  const { loadError, refreshAll, isLoading } = useData()
  // After a failure, the notice at the top offers it.
  if (loadError) return null
  return (
    <Button
      variant="quiet"
      size="small"
      disabled={isLoading}
      onClick={() => void refreshAll()}
      className={styles.refresh}
    >
      <RotateCw aria-hidden="true" />
      Actualizar datos
    </Button>
  )
}
