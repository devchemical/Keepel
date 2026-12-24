"use client"

import { useReducer, useState } from "react"
import Link from "next/link"
import { MoreVertical, Pencil, Plus, Trash2 } from "lucide-react"
import { DataRecovery, RefreshData } from "@/components/data/data-recovery"
import { View, ViewHeader } from "@/components/layout/view"
import { Button } from "@/components/ui/button"
import { Menu, MenuItem } from "@/components/ui/menu"
import { EmptyMessage } from "@/components/ui/message"
import { Plate } from "@/components/ui/plate"
import { SkeletonRows } from "@/components/ui/skeleton"
import { AddVehicleDialog } from "@/components/vehicles/add-vehicle-dialog"
import { DeleteVehicleDialog } from "@/components/vehicles/delete-vehicle-dialog"
import { EditVehicleDialog } from "@/components/vehicles/edit-vehicle-dialog"
import { useData, type Vehicle } from "@/contexts"
import { localToday } from "@/lib/data/calendar-day"
import { forecastDue, forecastName } from "@/lib/data/forecast-messages"
import { selectLaterScheduledServices, selectScheduledServices } from "@/lib/data/scheduled-services"
import { snapshotView } from "@/lib/data/snapshot-machine"
import { formatMileage } from "@/lib/formatters"
import { NO_ROW_ACTION, transitionRowAction } from "@/lib/ui/row-action"
import styles from "./vehicles-screen.module.css"

type VehicleAction = "editing" | "deleting"

export function VehiclesScreen() {
  const { vehicles, snapshot } = useData()
  const [adding, setAdding] = useState(false)
  const [rowAction, dispatchRowAction] = useReducer(transitionRowAction<Vehicle>, NO_ROW_ACTION)
  const view = snapshotView(snapshot)

  return (
    <View data-snapshot-status={snapshot.status}>
      <DataRecovery />
      <ViewHeader title="Vehículos">
        {view === "content" && (
          <Button aria-haspopup="dialog" onClick={() => setAdding(true)}>
            <Plus aria-hidden="true" />
            Añadir vehículo
          </Button>
        )}
      </ViewHeader>
      {view === "skeleton" && <VehiclesSkeleton />}
      {view === "content" &&
        (vehicles.length > 0 ? (
          <VehicleList onSelect={(action, row) => dispatchRowAction({ type: "SELECT", action, row })} />
        ) : (
          <EmptyMessage title="Aún no tienes vehículos">
            Añade el primero para llevar la cuenta de su mantenimiento.
          </EmptyMessage>
        ))}
      {view === "content" && <RefreshData />}

      {/* Outside the list: a write shows in it before it is confirmed, and the first or the last vehicle replaces it. */}
      <AddVehicleDialog open={adding} onOpenChange={setAdding} />
      {rowAction.status === "editing" && (
        <EditVehicleDialog
          vehicle={rowAction.row}
          open
          onOpenChange={(open) => !open && dispatchRowAction({ type: "CLEAR", action: "editing" })}
        />
      )}
      {rowAction.status === "deleting" && (
        <DeleteVehicleDialog
          vehicle={rowAction.row}
          open
          onOpenChange={(open) => !open && dispatchRowAction({ type: "CLEAR", action: "deleting" })}
        />
      )}
    </View>
  )
}

export function VehiclesSkeleton() {
  return (
    <div role="status" aria-label="Cargando vehículos" aria-busy="true">
      <SkeletonRows />
    </div>
  )
}

function VehicleList({ onSelect }: { onSelect(action: VehicleAction, vehicle: Vehicle): void }) {
  const { vehicles, scheduledServices } = useData()
  const today = localToday()
  const forecasts = [
    ...selectScheduledServices(scheduledServices, today),
    ...selectLaterScheduledServices(scheduledServices, today),
  ]

  return (
    <ul role="list" aria-label="Vehículos" className={styles.vehicles}>
      {vehicles.map((vehicle) => {
        const name = `${vehicle.make} ${vehicle.model}`
        const next = forecasts.find(({ service }) => service.vehicle_id === vehicle.id)
        const due = next && forecastDue(next)
        return (
          <li key={vehicle.id} className={styles.vehicle}>
            <div className={styles.identity}>
              <h2 className={styles.name}>
                <Link href={`/vehicles/${vehicle.id}/maintenance`}>{name}</Link>
              </h2>
              <p className={styles.facts}>
                <Plate value={vehicle.license_plate} />
                {[vehicle.year, vehicle.color?.toLowerCase()].filter(Boolean).join(", ")}
              </p>
            </div>
            <p className={vehicle.mileage === null ? styles.noMileage : styles.mileage}>
              {vehicle.mileage === null ? "Sin kilómetros" : formatMileage(vehicle.mileage)}
            </p>
            <p className={styles.next} data-overdue={next?.urgency === "overdue" || undefined}>
              <b>{next ? forecastName(next.service) : "Sin previsiones"}</b>
              {due && ` ${due.figure} ${due.meaning}`}
            </p>
            <div className={styles.menu}>
              <Menu
                trigger={
                  <Button aria-label={`Acciones de ${name}`} variant="quiet" size="icon">
                    <MoreVertical aria-hidden="true" />
                  </Button>
                }
              >
                <MenuItem onClick={() => onSelect("editing", vehicle)}>
                  <Pencil aria-hidden="true" />
                  Editar
                </MenuItem>
                <MenuItem tone="danger" onClick={() => onSelect("deleting", vehicle)}>
                  <Trash2 aria-hidden="true" />
                  Eliminar
                </MenuItem>
              </Menu>
            </div>
          </li>
        )
      })}
    </ul>
  )
}
