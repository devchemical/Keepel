"use client"

import { startTransition, useState, type CSSProperties } from "react"
import Link from "next/link"
import { clsx } from "clsx"
import { Button } from "@/components/ui/button"
import { Plate } from "@/components/ui/plate"
import { FORWARD, SharedTransition } from "@/components/ui/transition"
import type { ScheduledService, Vehicle } from "@/contexts"
import { forecastDue, forecastName } from "@/lib/data/forecast-messages"
import { TIMELINE_NOW, timelineMonths, vehicleTimeline, type ActivityDay } from "@/lib/data/maintenance-activity"
import type { ScheduledServiceRow } from "@/lib/data/scheduled-services"
import styles from "./vehicle-timelines.module.css"

const MAX_LISTED = 6

const at = (position: number) => ({ "--at": position }) as CSSProperties
const now = { "--now": TIMELINE_NOW } as CSSProperties

type LaneVehicle = Pick<Vehicle, "id" | "make" | "model" | "license_plate">
type LaneForecast = Pick<
  ScheduledService,
  "vehicle_id" | "type" | "description" | "scheduled_date" | "scheduled_mileage" | "vehicles"
>

interface VehicleTimelinesProps {
  vehicles: LaneVehicle[]
  activity: ActivityDay[]
  /** Every pending forecast, in order: the first of a vehicle is its next one. */
  forecasts: ScheduledServiceRow<LaneForecast>[]
  today: string
  /** Each lane opens its vehicle, unless the vehicles are an example. */
  linked?: boolean
}

/** One lane per vehicle: what has been done to it, today, and what is to come. The drawing repeats what the text says. */
export function VehicleTimelines({ vehicles, activity, forecasts, today, linked = true }: VehicleTimelinesProps) {
  const [showAll, setShowAll] = useState(false)
  const nextOf = (vehicle: LaneVehicle) => forecasts.findIndex(({ service }) => service.vehicle_id === vehicle.id)
  const rank = (vehicle: LaneVehicle) => {
    const index = nextOf(vehicle)
    return index < 0 ? Infinity : index
  }
  // `-` of two infinities is not a number; two vehicles with nothing pending keep their order.
  const ordered = vehicles.toSorted((a, b) => (rank(a) === rank(b) ? 0 : rank(a) - rank(b)))
  const hidden = showAll ? 0 : vehicles.length - MAX_LISTED

  return (
    <>
      <div className={styles.panel}>
        <div aria-hidden="true" className={styles.months}>
          {timelineMonths(today).map(({ day, label, position }) => (
            <span key={day} style={at(position)}>
              {label}
            </span>
          ))}
          <span className={styles.today} style={at(TIMELINE_NOW)}>
            hoy
          </span>
        </div>
        <ul role="list" aria-label="Vehículos" className={styles.lanes}>
          {(hidden > 0 ? ordered.slice(0, MAX_LISTED) : ordered).map((vehicle) => {
            const next = forecasts[nextOf(vehicle)]
            const { done, overdueFrom, planned } = vehicleTimeline(vehicle.id, activity, forecasts, today)
            const due = next && forecastDue(next)
            const name = (
              <span className={styles.name}>
                {vehicle.make} {vehicle.model}
              </span>
            )
            const plate = <Plate value={vehicle.license_plate ?? null} />
            const lane = (
              <>
                <span className={styles.identity}>
                  {linked ? <SharedTransition name={`vehicle-name-${vehicle.id}`}>{name}</SharedTransition> : name}
                  {linked ? <SharedTransition name={`vehicle-plate-${vehicle.id}`}>{plate}</SharedTransition> : plate}
                </span>
                <span aria-hidden="true" className={styles.road} style={now}>
                  {done.map((position) => (
                    <span key={position} className={clsx(styles.mark, styles.done)} style={at(position)} />
                  ))}
                  {overdueFrom !== null && <span className={styles.overdue} style={at(overdueFrom)} />}
                  {planned.map(({ position, soon }) => (
                    <span
                      key={position}
                      className={clsx(styles.mark, soon ? styles.soon : styles.later)}
                      style={at(position)}
                    />
                  ))}
                </span>
                <span className={styles.next} data-overdue={next?.urgency === "overdue" || undefined}>
                  <b>{next ? forecastName(next.service) : "Sin previsiones"}</b>
                  {due && ` ${due.figure} ${due.meaning}`}
                </span>
              </>
            )
            return (
              <li key={vehicle.id} className={styles.lane}>
                {linked ? (
                  <Link
                    href={`/vehicles/${vehicle.id}/maintenance`}
                    prefetch
                    transitionTypes={FORWARD}
                    className={styles.vehicle}
                  >
                    {lane}
                  </Link>
                ) : (
                  <div className={styles.vehicle}>{lane}</div>
                )}
              </li>
            )
          })}
        </ul>
        <ul role="list" aria-hidden="true" className={styles.key}>
          <li>
            <span className={clsx(styles.mark, styles.done)} />
            Hecho
          </li>
          <li>
            <span className={styles.overdue} />
            Vencido
          </li>
          <li>
            <span className={clsx(styles.mark, styles.soon)} />
            En 30 días
          </li>
          <li>
            <span className={clsx(styles.mark, styles.later)} />
            Más adelante
          </li>
        </ul>
      </div>
      {hidden > 0 && (
        <Button variant="quiet" size="small" onClick={() => startTransition(() => setShowAll(true))}>
          Ver {hidden} {hidden === 1 ? "vehículo" : "vehículos"} más
        </Button>
      )}
    </>
  )
}
