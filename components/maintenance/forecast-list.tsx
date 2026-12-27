"use client"

import { useState } from "react"
import { ForecastMenu, useForecastActions, type ForecastActions } from "@/components/maintenance/forecast-actions"
import { Button } from "@/components/ui/button"
import { Plate } from "@/components/ui/plate"
import { changeInPlace, RowTransition } from "@/components/ui/transition"
import type { ScheduledService } from "@/contexts"
import { forecastCriteria, forecastDue, forecastName } from "@/lib/data/forecast-messages"
import { maintenanceTypeLabel } from "@/lib/data/maintenance-types"
import type { ScheduledServiceRow } from "@/lib/data/scheduled-services"
import styles from "./forecast-list.module.css"

type ForecastRow = ScheduledServiceRow<ScheduledService>

const MAX_LISTED = 5

interface ForecastListProps {
  /** Overdue first, then by when they are due. */
  forecasts: ForecastRow[]
  showVehicle?: boolean
}

/** Pending forecasts, each with what can be done to it. */
export function ForecastList({ forecasts, showVehicle = false }: ForecastListProps) {
  const { ref, dialogs, actions } = useForecastActions()
  const [showAll, setShowAll] = useState(false)
  const hidden = showAll ? 0 : forecasts.length - MAX_LISTED

  return (
    <div ref={ref} tabIndex={-1} role="group" aria-label="Previsiones pendientes" className={styles.forecasts}>
      {forecasts.length > 0 && (
        <ul role="list" aria-label="Previsiones" className={styles.list}>
          {(hidden > 0 ? forecasts.slice(0, MAX_LISTED) : forecasts).map((forecast) => (
            <RowTransition key={forecast.service.id}>
              <Forecast forecast={forecast} showVehicle={showVehicle} actions={actions} />
            </RowTransition>
          ))}
        </ul>
      )}
      {hidden > 0 && (
        <Button
          variant="quiet"
          size="small"
          className={styles.more}
          onClick={() => changeInPlace(() => setShowAll(true))}
        >
          Ver {hidden} más
        </Button>
      )}
      {dialogs}
    </div>
  )
}

interface ForecastProps {
  forecast: ForecastRow
  showVehicle: boolean
  actions: ForecastActions
}

function Forecast({ forecast, showVehicle, actions }: ForecastProps) {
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
          disabled={actions.disabled}
          onClick={() => actions.complete(service)}
        >
          Completar
          <span className="sr-only"> {name}</span>
        </Button>
        <ForecastMenu service={service} actions={actions} />
      </div>
    </li>
  )
}
