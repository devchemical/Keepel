"use client"

import { startTransition, useId, useReducer, useRef, useState } from "react"
import { ChevronDown, MoreVertical, Pencil, X } from "lucide-react"
import { toast } from "sonner"
import { CompleteForecastDialog } from "@/components/maintenance/complete-forecast-dialog"
import { EditScheduledServiceDialog } from "@/components/maintenance/edit-scheduled-service-dialog"
import { Button } from "@/components/ui/button"
import { Menu, MenuItem } from "@/components/ui/menu"
import { Plate } from "@/components/ui/plate"
import { ToastAction } from "@/components/ui/toast-action"
import { RowTransition } from "@/components/ui/transition"
import { useData, type ScheduledService } from "@/contexts"
import { forecastCriteria, forecastDue, forecastName } from "@/lib/data/forecast-messages"
import { maintenanceTypeLabel } from "@/lib/data/maintenance-types"
import { OPERATION_SUCCESS_MESSAGES, operationMessage } from "@/lib/data/operation-messages"
import { scheduledServiceSchema } from "@/lib/data/scheduled-command"
import type { ScheduledServiceRow } from "@/lib/data/scheduled-services"
import { NO_ROW_ACTION, transitionRowAction } from "@/lib/ui/row-action"
import styles from "./forecast-list.module.css"

type ForecastRow = ScheduledServiceRow<ScheduledService>
type RowSelection = { action: "completing" | "editing"; row: ScheduledService }

const MAX_LISTED = 5
/** Time to read the toast, notice the mistake and reach «Deshacer». */
const UNDO_DURATION = 10_000

interface ForecastListProps {
  /** Overdue first, then by when they are due. */
  forecasts: ForecastRow[]
  /** Not due soon: listed on request. */
  later?: ForecastRow[]
  showVehicle?: boolean
}

/** Pending forecasts, each with what can be done to it. */
export function ForecastList({ forecasts, later = [], showVehicle = false }: ForecastListProps) {
  const { cancelScheduledService, createScheduledService } = useData()
  const [rowAction, dispatchRowAction] = useReducer(transitionRowAction<ScheduledService>, NO_ROW_ACTION)
  const [cancellingId, setCancellingId] = useState<string | null>(null)
  const [showAll, setShowAll] = useState(false)
  const [showLater, setShowLater] = useState(false)
  const laterListId = useId()
  const ref = useRef<HTMLDivElement>(null)

  /** A cancelled forecast never changes again: undoing plans the same work anew. */
  const recover = async (service: ScheduledService) => {
    try {
      const values = scheduledServiceSchema.parse({
        type: service.type,
        description: service.description ?? null,
        scheduled_date: service.scheduled_date ?? null,
        scheduled_mileage: service.scheduled_mileage ?? null,
        notes: service.notes ?? null,
      })
      const message = operationMessage("crud", await createScheduledService(service.vehicle_id, values))
      if (message) toast.error(message)
      else toast.success("Previsión recuperada")
    } catch {
      toast.error("No se pudo recuperar la previsión")
    }
  }

  const offerUndo = (service: ScheduledService) => {
    let undone = false
    const id = toast.success(OPERATION_SUCCESS_MESSAGES["schedule.cancel"], {
      duration: UNDO_DURATION,
      action: (
        <ToastAction
          onClick={() => {
            // The toast can still be pressed while it leaves.
            if (undone) return
            undone = true
            toast.dismiss(id)
            // The button that had focus is leaving.
            ref.current?.focus()
            void recover(service)
          }}
        >
          Deshacer
        </ToastAction>
      ),
    })
  }

  const cancel = async (service: ScheduledService) => {
    if (cancellingId) return
    setCancellingId(service.id)
    try {
      const message = operationMessage("crud", await cancelScheduledService(service.id))
      if (message) toast.error(message)
      else {
        offerUndo(service)
        // The cancelled row, and the menu button that had focus, are gone.
        ref.current?.focus()
      }
    } catch {
      toast.error("No se pudo confirmar la cancelación")
    } finally {
      setCancellingId(null)
    }
  }

  const row = (forecast: ForecastRow) => (
    <RowTransition key={forecast.service.id}>
      <Forecast
        forecast={forecast}
        showVehicle={showVehicle}
        disabled={cancellingId !== null}
        onSelect={({ action, row: selected }) => dispatchRowAction({ type: "SELECT", action, row: selected })}
        onCancel={() => void cancel(forecast.service)}
      />
    </RowTransition>
  )
  const hidden = showAll ? 0 : forecasts.length - MAX_LISTED

  return (
    <div ref={ref} tabIndex={-1} role="group" aria-label="Previsiones pendientes" className={styles.forecasts}>
      {forecasts.length > 0 && (
        <ul role="list" aria-label="Previsiones" className={styles.list}>
          {(hidden > 0 ? forecasts.slice(0, MAX_LISTED) : forecasts).map(row)}
        </ul>
      )}
      {hidden > 0 && (
        <Button
          variant="quiet"
          size="small"
          className={styles.more}
          onClick={() => startTransition(() => setShowAll(true))}
        >
          Ver {hidden} más
        </Button>
      )}
      {later.length > 0 && (
        <Button
          variant="quiet"
          size="small"
          aria-expanded={showLater}
          aria-controls={laterListId}
          className={styles.more}
          onClick={() => startTransition(() => setShowLater((open) => !open))}
        >
          Más adelante ({later.length})
          <ChevronDown aria-hidden="true" />
        </Button>
      )}
      {later.length > 0 && showLater && (
        <ul id={laterListId} role="list" aria-label="Más adelante" className={styles.list}>
          {later.map(row)}
        </ul>
      )}

      {rowAction.status === "completing" && (
        <CompleteForecastDialog
          forecast={rowAction.row}
          forecastName={forecastName(rowAction.row)}
          open
          onOpenChange={(open) => !open && dispatchRowAction({ type: "CLEAR", action: "completing" })}
        />
      )}
      {rowAction.status === "editing" && (
        <EditScheduledServiceDialog
          service={rowAction.row}
          open
          onOpenChange={(open) => !open && dispatchRowAction({ type: "CLEAR", action: "editing" })}
        />
      )}
    </div>
  )
}

interface ForecastProps {
  forecast: ForecastRow
  showVehicle: boolean
  disabled: boolean
  onSelect(selection: RowSelection): void
  onCancel(): void
}

function Forecast({ forecast, showVehicle, disabled, onSelect, onCancel }: ForecastProps) {
  const { service, urgency } = forecast
  const name = forecastName(service)
  const { figure, meaning } = forecastDue(forecast)
  const { vehicles: vehicle } = service

  return (
    <li aria-label={name} data-urgency={urgency} className={styles.forecast}>
      <p className={styles.due}>
        <span className={styles.figure}>{figure}</span> {meaning}
      </p>
      <div className={styles.info}>
        <p className={styles.name}>{name}</p>
        {showVehicle && vehicle && (
          <p className={styles.facts}>
            <Plate value={vehicle.license_plate ?? null} />
            {vehicle.make} {vehicle.model}
          </p>
        )}
        <p className={styles.facts}>
          {service.description && `${maintenanceTypeLabel(service.type)}, `}
          {forecastCriteria(service)}
        </p>
      </div>
      <div className={styles.actions}>
        <Button
          variant="secondary"
          aria-haspopup="dialog"
          disabled={disabled}
          onClick={() => onSelect({ action: "completing", row: service })}
        >
          Completar
          <span className="sr-only"> {name}</span>
        </Button>
        <Menu
          trigger={
            <Button variant="quiet" size="icon" aria-label={`Acciones de ${name}`}>
              <MoreVertical aria-hidden="true" />
            </Button>
          }
        >
          <MenuItem disabled={disabled} onClick={() => onSelect({ action: "editing", row: service })}>
            <Pencil aria-hidden="true" />
            Editar
          </MenuItem>
          <MenuItem disabled={disabled} onClick={onCancel}>
            <X aria-hidden="true" />
            Cancelar previsión
          </MenuItem>
        </Menu>
      </div>
    </li>
  )
}
