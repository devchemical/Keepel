"use client"

import { useId, useReducer, useRef, useState } from "react"
import { ChevronDown, MoreVertical, Pencil, X } from "lucide-react"
import { toast } from "sonner"
import { CancelForecastDialog } from "@/components/maintenance/cancel-forecast-dialog"
import { CompleteForecastDialog } from "@/components/maintenance/complete-forecast-dialog"
import { EditScheduledServiceDialog } from "@/components/maintenance/edit-scheduled-service-dialog"
import { Button } from "@/components/ui/button"
import { Menu, MenuItem } from "@/components/ui/menu"
import { Plate } from "@/components/ui/plate"
import { useData, type ScheduledService } from "@/contexts"
import { forecastCriteria, forecastDue, forecastName } from "@/lib/data/forecast-messages"
import { maintenanceTypeLabel } from "@/lib/data/maintenance-types"
import { OPERATION_SUCCESS_MESSAGES, operationMessage } from "@/lib/data/operation-messages"
import type { ScheduledServiceRow } from "@/lib/data/scheduled-services"
import { NO_ROW_ACTION, transitionRowAction } from "@/lib/ui/row-action"
import styles from "./forecast-list.module.css"

type ForecastRow = ScheduledServiceRow<ScheduledService>
type RowSelection = { action: "completing" | "editing" | "cancelling"; row: ScheduledService }

const MAX_LISTED = 5

interface ForecastListProps {
  /** Overdue first, then by when they are due. */
  forecasts: ForecastRow[]
  /** Not due soon: listed on request. */
  later?: ForecastRow[]
  showVehicle?: boolean
}

/** Pending forecasts, each with what can be done to it. */
export function ForecastList({ forecasts, later = [], showVehicle = false }: ForecastListProps) {
  const { cancelScheduledService } = useData()
  const [rowAction, dispatchRowAction] = useReducer(transitionRowAction<ScheduledService>, NO_ROW_ACTION)
  const [cancellingId, setCancellingId] = useState<string | null>(null)
  const [showAll, setShowAll] = useState(false)
  const [showLater, setShowLater] = useState(false)
  const laterListId = useId()
  const ref = useRef<HTMLDivElement>(null)

  const cancel = async (id: string) => {
    if (cancellingId) return
    setCancellingId(id)
    try {
      const message = operationMessage("crud", await cancelScheduledService(id))
      if (message) toast.error(message)
      else {
        toast.success(OPERATION_SUCCESS_MESSAGES["schedule.cancel"])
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
    <Forecast
      key={forecast.service.id}
      forecast={forecast}
      showVehicle={showVehicle}
      disabled={cancellingId !== null}
      onSelect={({ action, row: selected }) => dispatchRowAction({ type: "SELECT", action, row: selected })}
    />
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
        <Button variant="quiet" size="small" className={styles.more} onClick={() => setShowAll(true)}>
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
          onClick={() => setShowLater((open) => !open)}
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
      {rowAction.status === "cancelling" && (
        <CancelForecastDialog
          forecastName={forecastName(rowAction.row)}
          open
          onOpenChange={(open) => !open && dispatchRowAction({ type: "CLEAR", action: "cancelling" })}
          onConfirm={() => {
            dispatchRowAction({ type: "CLEAR", action: "cancelling" })
            void cancel(rowAction.row.id)
          }}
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
}

function Forecast({ forecast, showVehicle, disabled, onSelect }: ForecastProps) {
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
          <MenuItem disabled={disabled} onClick={() => onSelect({ action: "cancelling", row: service })}>
            <X aria-hidden="true" />
            Cancelar previsión
          </MenuItem>
        </Menu>
      </div>
    </li>
  )
}
