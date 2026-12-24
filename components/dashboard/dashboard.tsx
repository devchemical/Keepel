"use client"

import { useState } from "react"
import { Plus } from "lucide-react"
import { DataRecovery, RefreshData } from "@/components/data/data-recovery"
import { MonthlySpending } from "@/components/dashboard/monthly-spending"
import { VehicleTimelines } from "@/components/dashboard/vehicle-timelines"
import { View, ViewHeader, ViewSection, WideOnly } from "@/components/layout/view"
import { useAddMaintenance } from "@/components/maintenance/add-maintenance"
import { ForecastList } from "@/components/maintenance/forecast-list"
import { LogRecord, LogRecords, MaintenanceLog } from "@/components/maintenance/maintenance-log"
import { Button } from "@/components/ui/button"
import { EmptyMessage } from "@/components/ui/message"
import { Skeleton, SkeletonRows } from "@/components/ui/skeleton"
import { AddVehicleDialog } from "@/components/vehicles/add-vehicle-dialog"
import { useData } from "@/contexts"
import { localToday } from "@/lib/data/calendar-day"
import { forecastHeadline, forecastOutlook } from "@/lib/data/forecast-messages"
import { selectLaterScheduledServices, selectScheduledServices } from "@/lib/data/scheduled-services"
import { snapshotView } from "@/lib/data/snapshot-machine"
import styles from "./dashboard.module.css"

/** The home page of an account: what needs attention first, then each vehicle, then what was spent. */
export function Dashboard() {
  const { vehicles, snapshot } = useData()
  const [addingVehicle, setAddingVehicle] = useState(false)
  const view = snapshotView(snapshot)

  return (
    <View data-snapshot-status={snapshot.status}>
      <DataRecovery />
      {view === "skeleton" ? (
        <DashboardSkeleton />
      ) : view !== "content" ? (
        <ViewHeader title="Inicio" />
      ) : vehicles.length === 0 ? (
        <ViewHeader
          title="Añade tu primer vehículo"
          description="Después podrás apuntar lo que se le hace y lo que le toca."
        >
          <Button aria-haspopup="dialog" onClick={() => setAddingVehicle(true)}>
            <Plus aria-hidden="true" />
            Añadir vehículo
          </Button>
        </ViewHeader>
      ) : (
        <Overview onAddVehicle={() => setAddingVehicle(true)} />
      )}
      {view === "content" && <RefreshData />}
      <AddVehicleDialog open={addingVehicle} onOpenChange={setAddingVehicle} />
    </View>
  )
}

function Overview({ onAddVehicle }: { onAddVehicle(): void }) {
  const { vehicles, maintenanceRecords, scheduledServices, activity } = useData()
  const addMaintenance = useAddMaintenance()
  const today = localToday()
  const due = selectScheduledServices(scheduledServices, today)
  const later = selectLaterScheduledServices(scheduledServices, today)
  const forecasts = [...due, ...later]

  return (
    <>
      <ViewHeader title={forecastHeadline(forecasts)} description={forecastOutlook(forecasts)}>
        {forecasts.length === 0 ? (
          <Button variant="secondary" aria-haspopup="dialog" onClick={() => addMaintenance("planned")}>
            Añadir previsión
          </Button>
        ) : null}
        <WideOnly>
          <Button aria-haspopup="dialog" onClick={() => addMaintenance()}>
            <Plus aria-hidden="true" />
            Añadir mantenimiento
          </Button>
        </WideOnly>
      </ViewHeader>

      {/* Stays without rows: after cancelling the last one, focus has somewhere to go. */}
      <ForecastList forecasts={due} later={later} showVehicle />

      <ViewSection
        title="Tus vehículos"
        aside={
          <Button variant="quiet" size="small" aria-haspopup="dialog" onClick={onAddVehicle}>
            <Plus aria-hidden="true" />
            Añadir vehículo
          </Button>
        }
      >
        <VehicleTimelines vehicles={vehicles} activity={activity} forecasts={forecasts} today={today} />
      </ViewSection>

      <div className={styles.pair}>
        <MonthlySpending today={today} />
        <ViewSection title="Últimos mantenimientos">
          {maintenanceRecords.length === 0 ? (
            <EmptyMessage
              title="Todavía no has apuntado ninguno"
              action={
                <Button variant="secondary" aria-haspopup="dialog" onClick={() => addMaintenance("done")}>
                  Apuntar el primero
                </Button>
              }
            >
              Aquí verás lo último que se ha hecho a tus vehículos.
            </EmptyMessage>
          ) : (
            <MaintenanceLog brief>
              <LogRecords label="Últimos mantenimientos">
                {maintenanceRecords.slice(0, 5).map((record) => (
                  <LogRecord key={record.id} record={record} />
                ))}
              </LogRecords>
            </MaintenanceLog>
          )}
        </ViewSection>
      </div>
    </>
  )
}

function DashboardSkeleton() {
  return (
    <>
      <div role="status" aria-label="Cargando tus vehículos" aria-busy="true">
        <Skeleton width="22rem" height="2.75rem" />
      </div>
      <SkeletonRows count={2} />
      <Skeleton height="18rem" />
      <SkeletonRows />
    </>
  )
}
