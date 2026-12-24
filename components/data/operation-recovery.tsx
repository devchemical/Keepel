"use client"

import { toast } from "sonner"
import { useData } from "@/contexts"
import { Button } from "@/components/ui/button"
import { Notice } from "@/components/ui/notice"
import { maintenanceTypeLabel } from "@/lib/data/maintenance-types"
import type { PendingCommand } from "@/lib/data/pending-operations"
import {
  JOURNAL_RECOVERY_ALERT,
  OPERATION_LABELS,
  RECOVERY_STATUS_MESSAGES,
  replayRejectionToast,
} from "@/lib/data/operation-messages"
import { formatCurrency, formatDate, formatMileage } from "@/lib/formatters"
import styles from "./data-recovery.module.css"

type OperationRecoveryProps = {
  /**
   * The operation owned by the editor embedding this panel. That editor shows its rejection inline,
   * so the panel does not toast it too; the standalone panel omits it.
   */
  ownedOperationId?: string | null
}

export function OperationRecovery({ ownedOperationId = null }: OperationRecoveryProps = {}) {
  const {
    pendingOperations,
    reconcileDataOperation,
    reconcileMaintenanceBatch,
    replayOperation,
    operationStorageError,
  } = useData()
  // An explicit, user-initiated resend of the retained command with the same operation id.
  const replay = async (command: PendingCommand) => {
    const message = replayRejectionToast(command, await replayOperation(command.operationId), ownedOperationId)
    if (message) toast.error(message)
  }
  return (
    <>
      {operationStorageError && (
        <Notice role="alert" tone="danger">
          {JOURNAL_RECOVERY_ALERT}
        </Notice>
      )}
      {pendingOperations.map(({ command, status }) => (
        <Notice
          key={command.operationId}
          tone="warn"
          className={styles.operation}
          data-operation-status={status}
          data-operation-id={command.operationId}
        >
          <p role="status">
            {OPERATION_LABELS[command.action]}: {RECOVERY_STATUS_MESSAGES[status]}
          </p>
          {command.action === "maintenance.batch" && <BatchDetails command={command} />}
          <p className={styles.reference}>Referencia: {command.operationId}</p>
          {status !== "sending" && (
            <div className={styles.actions}>
              <Button
                variant="secondary"
                disabled={status === "checking"}
                onClick={() =>
                  void (command.action === "maintenance.batch"
                    ? reconcileMaintenanceBatch(command)
                    : reconcileDataOperation(command.operationId))
                }
              >
                Comprobar resultado
              </Button>
              <Button variant="secondary" disabled={status === "checking"} onClick={() => void replay(command)}>
                Reintentar misma operación
              </Button>
            </div>
          )}
        </Notice>
      ))}
    </>
  )
}

/** What was sent, in the person's words, to recognise it before checking it or sending it again. */
function BatchDetails({ command }: { command: Extract<PendingCommand, { action: "maintenance.batch" }> }) {
  const { vehicles } = useData()
  const vehicle = vehicles.find(({ id }) => id === command.vehicleId)
  const { service_date, mileage, notes, services } = command.batch
  return (
    <details className={styles.details}>
      <summary>Qué se envió</summary>
      <dl>
        {vehicle && (
          <>
            <dt>Vehículo</dt>
            <dd>
              {vehicle.make} {vehicle.model}
            </dd>
          </>
        )}
        <dt>Fecha</dt>
        <dd>{formatDate(service_date)}</dd>
        <dt>{services.length === 1 ? "Trabajo" : "Trabajos"}</dt>
        <dd>
          {services
            .map(({ type, description, cost }) =>
              [maintenanceTypeLabel(type), description, cost !== null && formatCurrency(cost)]
                .filter(Boolean)
                .join(", ")
            )
            .join("; ")}
        </dd>
        {mileage !== null && (
          <>
            <dt>Kilómetros</dt>
            <dd>{formatMileage(mileage)}</dd>
          </>
        )}
        {notes && (
          <>
            <dt>Notas</dt>
            <dd>{notes}</dd>
          </>
        )}
      </dl>
    </details>
  )
}
