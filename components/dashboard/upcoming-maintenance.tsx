"use client"

import { Gauge } from "lucide-react"
import { ViewSection } from "@/components/layout/view"
import { useAddMaintenance } from "@/components/maintenance/add-maintenance"
import { ForecastMenu, useForecastActions, type ForecastActions } from "@/components/maintenance/forecast-actions"
import { Button } from "@/components/ui/button"
import { EmptyMessage } from "@/components/ui/message"
import { Plate } from "@/components/ui/plate"
import { RowTransition } from "@/components/ui/transition"
import type { ScheduledService } from "@/contexts"
import { formatCalendarDay } from "@/lib/data/calendar-day"
import { forecastCountdown, forecastDue, forecastName } from "@/lib/data/forecast-messages"
import type { ScheduledServiceRow } from "@/lib/data/scheduled-services"
import { formatMileage } from "@/lib/formatters"
import styles from "./upcoming-maintenance.module.css"

type ForecastRow = ScheduledServiceRow<ScheduledService>

interface UpcomingMaintenanceProps {
  /** Not due yet, in order: by day, and then those with only a mileage. */
  forecasts: ForecastRow[]
  today: string
  /** The page already offers to add the first one. */
  first: boolean
}

/** What is to come, month by month. What only depends on the mileage has no month, and goes last. */
export function UpcomingMaintenance({ forecasts, today, first }: UpcomingMaintenanceProps) {
  const { ref, dialogs, actions } = useForecastActions()
  const addMaintenance = useAddMaintenance()

  return (
    <ViewSection
      title="Próximos mantenimientos"
      aside={
        !first && (
          <Button variant="secondary" size="small" aria-haspopup="dialog" onClick={() => addMaintenance("planned")}>
            Añadir previsión
          </Button>
        )
      }
    >
      <div ref={ref} tabIndex={-1} role="group" aria-label="Próximas previsiones" className={styles.months}>
        {forecasts.length === 0 && (
          <EmptyMessage title="Nada a la vista">Lo que prevés para más adelante aparece aquí, mes a mes.</EmptyMessage>
        )}
        {byMonth(forecasts).map(({ month, rows }) => {
          const name = month === null ? "Por kilómetros" : monthName(month)
          const year = month !== null && month.slice(0, 4) !== today.slice(0, 4) ? month.slice(0, 4) : null
          return (
            <div key={month} className={styles.month}>
              <h3 className={styles.monthName}>
                {name}
                {year && <span> {year}</span>}
              </h3>
              <ul role="list" aria-label={year ? `${name} de ${year}` : name}>
                {rows.map((row) => (
                  <RowTransition key={row.service.id}>
                    <UpcomingRow forecast={row} actions={actions} />
                  </RowTransition>
                ))}
              </ul>
            </div>
          )
        })}
        {dialogs}
      </div>
    </ViewSection>
  )
}

function UpcomingRow({ forecast, actions }: { forecast: ForecastRow; actions: ForecastActions }) {
  const { service, urgency, daysUntil } = forecast
  const { scheduled_date: day, scheduled_mileage: mileage, vehicles: vehicle } = service
  const name = forecastName(service)
  const { figure, meaning } =
    day && daysUntil !== null
      ? {
          figure: forecastCountdown(daysUntil),
          meaning: typeof mileage === "number" ? `o a los ${formatMileage(mileage)}` : "",
        }
      : forecastDue(forecast)

  return (
    <li aria-label={name} data-urgency={urgency} className={styles.row}>
      <p className={styles.day}>
        {day ? (
          <>
            <b>{Number(day.slice(8))}</b> <span>{formatCalendarDay(day, { weekday: "short" })}</span>
          </>
        ) : (
          <Gauge aria-hidden="true" />
        )}
      </p>
      <div className={styles.what}>
        <p className={styles.name}>{name}</p>
        {vehicle && (
          <p className={styles.vehicle}>
            <Plate value={vehicle.license_plate ?? null} />
            {vehicle.make} {vehicle.model}
          </p>
        )}
      </div>
      <p className={styles.left}>
        <b>{figure}</b> {meaning}
      </p>
      <ForecastMenu service={service} actions={actions} withComplete />
    </li>
  )
}

function byMonth(forecasts: ForecastRow[]) {
  const groups = new Map<string | null, ForecastRow[]>()
  for (const row of forecasts) {
    const month = row.service.scheduled_date?.slice(0, 7) ?? null
    groups.set(month, [...(groups.get(month) ?? []), row])
  }
  return [...groups].map(([month, rows]) => ({ month, rows }))
}

function monthName(month: string) {
  const name = formatCalendarDay(`${month}-01`, { month: "long" })
  return name.charAt(0).toUpperCase() + name.slice(1)
}
