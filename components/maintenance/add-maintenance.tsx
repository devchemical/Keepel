"use client"

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react"
import { useParams } from "next/navigation"
import { DataRecovery } from "@/components/data/data-recovery"
import { ButtonLink } from "@/components/ui/button"
import { Dialog } from "@/components/ui/dialog"
import { Field, Select } from "@/components/ui/field"
import { Plate } from "@/components/ui/plate"
import { useData, type Vehicle } from "@/contexts"
import { snapshotView } from "@/lib/data/snapshot-machine"
import { ForecastForm, useNewForecast } from "./forecast-form"
import { PerformedMaintenanceForm, usePerformedMaintenance } from "./performed-maintenance-form"
import styles from "./add-maintenance.module.css"

type Moment = "done" | "planned"

/** Beyond these, a list of radios would push the form off the screen. */
const MAX_LISTED_VEHICLES = 5

// Outside the shell there is nothing to add to: a view may render there for an instant when the session ends.
const AddMaintenanceContext = createContext<(moment?: Moment) => void>(() => {})

/** Opens the one dialog that adds maintenance, done or to do, to any vehicle. Without a moment, it goes on as it was. */
export function useAddMaintenance() {
  return useContext(AddMaintenanceContext)
}

export function AddMaintenanceProvider({ children }: { children: ReactNode }) {
  const { vehicles } = useData()
  const { id: routeVehicleId } = useParams<{ id?: string }>()
  const [open, setOpen] = useState(false)
  const [moment, setMoment] = useState<Moment>("done")
  const [chosenId, setChosenId] = useState<string | null>(null)
  // Choices of a saved form are dropped on the next opening, so they do not change while the dialog closes.
  const saved = useRef(false)

  const vehicleId =
    vehicles.find((vehicle) => vehicle.id === chosenId)?.id ?? (vehicles.length === 1 ? vehicles[0].id : null)
  const performed = usePerformedMaintenance({
    vehicleId,
    open: open && moment === "done",
    onOpenChange: setOpen,
    onConfirmed: () => (saved.current ||= moment === "done"),
  })
  const forecast = useNewForecast({
    vehicleId,
    open: open && moment === "planned",
    onOpenChange: setOpen,
    onConfirmed: () => (saved.current ||= moment === "planned"),
  })
  const active = moment === "done" ? performed : forecast

  const show = (wanted?: Moment) => {
    const current = saved.current ? null : vehicleId
    const here = vehicles.find((vehicle) => vehicle.id === routeVehicleId)?.id ?? null
    if (wanted ?? saved.current) setMoment(wanted ?? "done")
    if (here ?? saved.current) setChosenId(here)
    if (here && current && here !== current) {
      // What was typed for one vehicle, its mileage above all, is wrong for another.
      performed.reset()
      if (!forecast.locked) forecast.reset()
    }
    saved.current = false
    setOpen(true)
  }
  const latestShow = useRef(show)
  useEffect(() => {
    latestShow.current = show
  })
  const add = useCallback((wanted?: Moment) => latestShow.current(wanted), [])

  return (
    <AddMaintenanceContext value={add}>
      {children}
      <Dialog open={open} onOpenChange={active.editor.setOpen} title="Añadir mantenimiento">
        {vehicles.length === 0 ? (
          <NoVehicles onLeave={() => setOpen(false)} />
        ) : (
          <>
            <VehicleChoice
              vehicles={vehicles}
              value={active.vehicleId}
              onValueChange={setChosenId}
              disabled={active.locked}
            />
            <MomentChoice value={moment} onValueChange={setMoment} disabled={active.editor.submitting} />
            {moment === "done" ? <PerformedMaintenanceForm form={performed} /> : <ForecastForm form={forecast} />}
          </>
        )}
      </Dialog>
    </AddMaintenanceContext>
  )
}

function NoVehicles({ onLeave }: { onLeave(): void }) {
  const { snapshot } = useData()
  const view = snapshotView(snapshot)
  if (view === "skeleton") return <p role="status">Cargando tus vehículos…</p>
  if (view !== "content") return <DataRecovery />
  return (
    <>
      <p>Aún no tienes vehículos. Añade el primero para apuntar su mantenimiento.</p>
      <ButtonLink href="/vehicles" onClick={onLeave}>
        Ir a Vehículos
      </ButtonLink>
    </>
  )
}

interface ChoiceProps<Value> {
  value: Value
  onValueChange(value: Value): void
  disabled: boolean
}

const vehicleName = ({ make, model }: Vehicle) => `${make} ${model}`

function VehicleChoice({
  vehicles,
  value,
  onValueChange,
  disabled,
}: Omit<ChoiceProps<string>, "value"> & { vehicles: Vehicle[]; value: string | null }) {
  if (vehicles.length > MAX_LISTED_VEHICLES)
    return (
      <Field label="Vehículo">
        <Select value={value ?? ""} onValueChange={onValueChange} disabled={disabled} placeholder="Elige el vehículo">
          {vehicles.map((vehicle) => (
            <option key={vehicle.id} value={vehicle.id}>
              {vehicleName(vehicle)}, {vehicle.license_plate ?? "sin matrícula"}
            </option>
          ))}
        </Select>
      </Field>
    )

  return (
    <fieldset disabled={disabled} className={styles.vehicles}>
      <legend className={styles.legend}>Vehículo</legend>
      {vehicles.map((vehicle) => (
        <label key={vehicle.id} className={styles.vehicle}>
          <input
            type="radio"
            name="add-maintenance-vehicle"
            checked={vehicle.id === value}
            onChange={() => onValueChange(vehicle.id)}
          />
          <span className={styles.vehicleName}>{vehicleName(vehicle)}</span>
          <Plate value={vehicle.license_plate ?? null} />
        </label>
      ))}
    </fieldset>
  )
}

const MOMENTS: { value: Moment; label: string }[] = [
  { value: "done", label: "Ya está hecho" },
  { value: "planned", label: "Está por hacer" },
]

function MomentChoice({ value, onValueChange, disabled }: ChoiceProps<Moment>) {
  return (
    <fieldset disabled={disabled} className={styles.moments}>
      <legend className="sr-only">Cuándo</legend>
      {MOMENTS.map((option) => (
        <label key={option.value} className={styles.moment}>
          <input
            type="radio"
            name="add-maintenance-moment"
            checked={option.value === value}
            onChange={() => onValueChange(option.value)}
          />
          {option.label}
        </label>
      ))}
    </fieldset>
  )
}
