"use client"

import { useState } from "react"
import { MileageChart } from "@/components/dashboard/mileage-chart"
import { ViewSection } from "@/components/layout/view"
import { Button } from "@/components/ui/button"
import { Chips } from "@/components/ui/chips"
import { Field, Select } from "@/components/ui/field"
import { EmptyMessage } from "@/components/ui/message"
import { MileageDialog } from "@/components/vehicles/mileage-dialog"
import type { Vehicle } from "@/contexts"
import { addMonths, mileageEvolution, vehicleReadings, type MileageReading } from "@/lib/data/mileage-evolution"
import { formatMileage, formatShortDate } from "@/lib/formatters"
import styles from "./mileage.module.css"

type Range = "3" | "6" | "12"

const RANGES: { value: Range; label: string }[] = [
  { value: "3", label: "3 meses" },
  { value: "6", label: "6 meses" },
  { value: "12", label: "1 año" },
]
const IN_RANGE: Record<Range, string> = { "3": "En 3 meses", "6": "En 6 meses", "12": "En un año" }

/** Beyond these, chips would push the chart off the screen. */
const MAX_CHIPS = 5

/** Readings are days apart, so what comes out of them is not exact. */
const about = (mileage: number) => formatMileage(Math.round(mileage / 10) * 10)

interface MileageProps {
  /** At least one. */
  vehicles: Vehicle[]
  readings: MileageReading[]
  today: string
}

/** What the odometer of a vehicle shows and how it got there. */
export function Mileage({ vehicles, readings, today }: MileageProps) {
  const [range, setRange] = useState<Range>("6")
  // Starts in the one with most to tell, and stays there whatever the next load brings.
  const [chosenId, setChosenId] = useState(() => mostRead(vehicles, readings)?.id)
  const [updating, setUpdating] = useState(false)
  const vehicle = vehicles.find(({ id }) => id === chosenId) ?? vehicles[0]
  const own = vehicleReadings(vehicle, readings, today)
  const evolution = mileageEvolution(own, today, Number(range))
  const last = own.at(-1)

  return (
    <ViewSection
      title="Kilometraje"
      aside={<Chips<Range> label="Periodo" value={range} options={RANGES} onValueChange={setRange} />}
    >
      <div className={styles.panel}>
        {vehicles.length > 1 && (
          <div className={styles.choice}>
            <VehicleChoice vehicles={vehicles} value={vehicle.id} onValueChange={setChosenId} />
          </div>
        )}
        <div className={styles.now}>
          <p className={styles.figure}>{formatMileage(vehicle.mileage)}</p>
          {last && last.mileage === vehicle.mileage && (
            <p className={styles.seen}>Anotado el {formatShortDate(last.day)}</p>
          )}
          {evolution && (
            <dl className={styles.facts}>
              <div>
                <dt>{IN_RANGE[range]}</dt>
                <dd>+{about(evolution.distance)}</dd>
              </div>
              {evolution.perMonth !== null && (
                <div>
                  <dt>De media al mes</dt>
                  <dd>{about(evolution.perMonth)}</dd>
                </div>
              )}
            </dl>
          )}
          <Button variant="secondary" aria-haspopup="dialog" onClick={() => setUpdating(true)}>
            Actualizar kilómetros
          </Button>
        </div>
        {evolution ? (
          <MileageChart
            key={`${vehicle.id} ${range}`}
            name={vehicleName(vehicle)}
            points={evolution.points}
            cut={evolution.cut}
            from={addMonths(today, -Number(range))}
            to={today}
          />
        ) : (
          <EmptyMessage title="Aún no hay evolución">
            Aparecerá cuando haya kilómetros anotados en dos días distintos de este periodo, a mano o con un
            mantenimiento.
          </EmptyMessage>
        )}
      </div>
      {updating && <MileageDialog vehicle={vehicle} open onOpenChange={setUpdating} />}
    </ViewSection>
  )
}

const vehicleName = ({ make, model }: Vehicle) => `${make} ${model}`

function mostRead(vehicles: Vehicle[], readings: MileageReading[]) {
  const count = ({ id }: Vehicle) => readings.filter(({ vehicle_id }) => vehicle_id === id).length
  return vehicles.toSorted((a, b) => count(b) - count(a))[0]
}

interface VehicleChoiceProps {
  vehicles: Vehicle[]
  value: string
  onValueChange(id: string): void
}

function VehicleChoice({ vehicles, value, onValueChange }: VehicleChoiceProps) {
  const options = vehicles.map((vehicle) => {
    const name = vehicleName(vehicle)
    const repeated = vehicles.some((other) => other.id !== vehicle.id && vehicleName(other) === name)
    return { value: vehicle.id, label: repeated ? `${name}, ${vehicle.license_plate ?? "sin matrícula"}` : name }
  })
  if (vehicles.length <= MAX_CHIPS)
    return <Chips label="Vehículo" value={value} options={options} onValueChange={onValueChange} />
  return (
    <Field label="Vehículo">
      <Select value={value} onValueChange={onValueChange}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </Select>
    </Field>
  )
}
