"use client"

import { useEffect, useReducer, useState } from "react"
import { ChevronLeft, MoreVertical, Pencil, Plus, Trash2 } from "lucide-react"
import { DataRecovery, RefreshData } from "@/components/data/data-recovery"
import { View, ViewHeader, ViewSection, WideOnly } from "@/components/layout/view"
import { useAddMaintenance } from "@/components/maintenance/add-maintenance"
import { ForecastList } from "@/components/maintenance/forecast-list"
import { LogRecord, LogRecords, LogYear, MaintenanceLog } from "@/components/maintenance/maintenance-log"
import { Button, ButtonLink } from "@/components/ui/button"
import { Chips } from "@/components/ui/chips"
import { Menu, MenuItem } from "@/components/ui/menu"
import { EmptyMessage } from "@/components/ui/message"
import { Plate } from "@/components/ui/plate"
import { Skeleton, SkeletonRows } from "@/components/ui/skeleton"
import {
  BACK,
  ReflowTransition,
  RevealTransition,
  SharedTransition,
  useDeferredData,
  useSnapshotView,
} from "@/components/ui/transition"
import { MileageDialog } from "@/components/vehicles/mileage-dialog"
import { useData, type MaintenanceRecord, type Vehicle } from "@/contexts"
import { formatCalendarDay, localToday } from "@/lib/data/calendar-day"
import { summaryTypes, yearTotals, type YearTotals } from "@/lib/data/maintenance-activity"
import { maintenanceTypeLabel } from "@/lib/data/maintenance-types"
import { selectLaterScheduledServices, selectScheduledServices } from "@/lib/data/scheduled-services"
import { formatCount, formatCurrency, formatMileage } from "@/lib/formatters"
import { NO_ROW_ACTION, transitionRowAction } from "@/lib/ui/row-action"
import { DeleteMaintenanceDialog } from "./delete-maintenance-dialog"
import { EditMaintenanceDialog } from "./edit-maintenance-dialog"
import styles from "./vehicle-history-screen.module.css"

/** Everything about one vehicle: what it needs and what has been done to it. */
export function VehicleHistoryScreen({ id }: { id: string }) {
  const { vehicles, selectHistory, snapshot, isLoading } = useData()
  useEffect(() => {
    selectHistory(id)
    return () => selectHistory()
  }, [id, selectHistory])
  const view = useSnapshotView(snapshot)
  const vehicle = vehicles.find((row) => row.id === id)

  return (
    <View data-snapshot-status={snapshot.status}>
      <DataRecovery />
      {view === "content" && vehicle ? (
        <RevealTransition>
          <VehicleHeader vehicle={vehicle} />
          <Forecasts vehicleId={id} />
          <History vehicleId={id} />
          <RefreshData />
        </RevealTransition>
      ) : view === "skeleton" || (view === "content" && isLoading) ? (
        <RevealTransition>
          <VehicleHistorySkeleton />
        </RevealTransition>
      ) : (
        <ViewHeader
          title={view === "content" ? "Este vehículo ya no está" : "Vehículo"}
          description={view === "content" ? "Puede que se haya eliminado." : undefined}
        >
          <ButtonLink variant="secondary" href="/vehicles">
            Ver tus vehículos
          </ButtonLink>
        </ViewHeader>
      )}
    </View>
  )
}

function VehicleHistorySkeleton() {
  return (
    <>
      <div role="status" aria-label="Cargando vehículo" aria-busy="true">
        <Skeleton width="20rem" height="2.75rem" />
      </div>
      <SkeletonRows count={1} />
      <SkeletonRows />
    </>
  )
}

function VehicleHeader({ vehicle }: { vehicle: Vehicle }) {
  const [updating, setUpdating] = useState(false)
  return (
    <div className={styles.vehicle}>
      <ButtonLink variant="quiet" size="small" className={styles.back} href="/vehicles" prefetch transitionTypes={BACK}>
        <ChevronLeft aria-hidden="true" />
        Vehículos
      </ButtonLink>
      <ViewHeader
        title={`${vehicle.make} ${vehicle.model}`}
        transitionName={`vehicle-name-${vehicle.id}`}
        description={
          <span className={styles.facts}>
            <SharedTransition name={`vehicle-plate-${vehicle.id}`}>
              <Plate value={vehicle.license_plate} />
            </SharedTransition>
            {[vehicle.year, vehicle.color?.toLowerCase(), vehicle.vin && `bastidor ${vehicle.vin}`]
              .filter(Boolean)
              .join(", ")}
          </span>
        }
      />
      <div className={styles.odometer}>
        {vehicle.mileage !== null && <p className={styles.mileage}>{formatMileage(vehicle.mileage)}</p>}
        <Button
          variant="quiet"
          size="small"
          aria-haspopup="dialog"
          className={styles.updateMileage}
          onClick={() => setUpdating(true)}
        >
          Actualizar kilómetros
        </Button>
      </div>
      {updating && <MileageDialog vehicle={vehicle} open onOpenChange={setUpdating} />}
    </div>
  )
}

function Forecasts({ vehicleId }: { vehicleId: string }) {
  const scheduledServices = useDeferredData(useData().scheduledServices)
  const addMaintenance = useAddMaintenance()
  const own = scheduledServices.filter((service) => service.vehicle_id === vehicleId)
  const today = localToday()
  const forecasts = [...selectScheduledServices(own, today), ...selectLaterScheduledServices(own, today)]

  return (
    <ViewSection
      title="Previsiones"
      aside={
        <Button variant="quiet" size="small" aria-haspopup="dialog" onClick={() => addMaintenance("planned")}>
          <Plus aria-hidden="true" />
          Añadir previsión
        </Button>
      }
    >
      {forecasts.length === 0 && <p className={styles.none}>No hay nada previsto para este vehículo.</p>}
      <ForecastList forecasts={forecasts} />
    </ViewSection>
  )
}

const ALL_TYPES = "all"

function History({ vehicleId }: { vehicleId: string }) {
  const { history: loaded, filterHistory, changeHistoryPage, isLoading } = useData()
  const addMaintenance = useAddMaintenance()
  const current = loaded?.vehicleId === vehicleId ? loaded : null
  // One list gives way to the next. The filter over it answers at once, and is not a change of the list.
  const history = useDeferredData(current && { ...current, requestedType: current.type })
  const years = history ? yearTotals(history.summary, history.type) : []
  // While another type loads its choice shows at once; if the load fails, the choice is again the list on screen.
  const chosen = current && (isLoading ? current.requestedType : current.type)
  const types = history ? summaryTypes(history.summary) : []
  const listed = chosen && !types.includes(chosen) ? [...types, chosen] : types

  return (
    <ViewSection
      title="Historial"
      aside={
        <WideOnly>
          <Button aria-haspopup="dialog" onClick={() => addMaintenance("done")}>
            <Plus aria-hidden="true" />
            Añadir mantenimiento
          </Button>
        </WideOnly>
      }
    >
      {!history && isLoading && (
        <div role="status" aria-label="Cargando historial" aria-busy="true">
          <SkeletonRows />
        </div>
      )}
      {history && history.summary.length === 0 && (
        <EmptyMessage
          title="Todavía no hay mantenimientos"
          action={
            <Button variant="secondary" aria-haspopup="dialog" onClick={() => addMaintenance("done")}>
              Apuntar el primero
            </Button>
          }
        >
          Apunta el último que recuerdes: con su fecha y sus kilómetros sabrás cuándo toca el siguiente.
        </EmptyMessage>
      )}
      {history && listed.length > 1 && (
        <Chips
          label="Tipo de mantenimiento"
          value={chosen ?? ALL_TYPES}
          options={[
            { value: ALL_TYPES, label: "Todos" },
            ...listed.map((type) => ({ value: type, label: maintenanceTypeLabel(type) })),
          ]}
          onValueChange={(type) => filterHistory(type === ALL_TYPES ? null : type)}
        />
      )}
      {history && history.summary.length > 0 && (
        <ReflowTransition>
          <div className={styles.history} aria-busy={isLoading}>
            <p role="status">{describeTotals(years)}</p>
            <Records records={history.records} years={years} vehicleId={vehicleId} />
            {(history.page > 1 || history.hasNext) && (
              <nav aria-label="Paginación del historial" className={styles.pages}>
                <Button
                  variant="secondary"
                  disabled={isLoading || history.page <= 1}
                  onClick={() => changeHistoryPage("previous")}
                >
                  Página anterior
                </Button>
                <span role="status">Página {history.page}</span>
                <Button
                  variant="secondary"
                  disabled={isLoading || !history.hasNext}
                  onClick={() => changeHistoryPage("next")}
                >
                  Página siguiente
                </Button>
              </nav>
            )}
          </div>
        </ReflowTransition>
      )}
    </ViewSection>
  )
}

function describeTotals(years: YearTotals[]) {
  const count = years.reduce((sum, { recordCount }) => sum + recordCount, 0)
  const cents = years.reduce((sum, { totalCost }) => sum + Math.round(totalCost * 100), 0)
  return `${formatCount(count, "mantenimiento")}, ${formatCurrency(cents / 100)}`
}

interface RecordsProps {
  records: MaintenanceRecord[]
  /** Of the whole history: a year that goes on in another page still shows its own total. */
  years: YearTotals[]
  vehicleId: string
}

function Records({ records, years, vehicleId }: RecordsProps) {
  const [rowAction, dispatchRowAction] = useReducer(transitionRowAction<MaintenanceRecord>, NO_ROW_ACTION)
  const byYear = Map.groupBy(records, ({ service_date }) => Number(service_date.slice(0, 4)))

  return (
    <>
      <MaintenanceLog>
        {[...byYear].map(([year, ofYear]) => (
          <LogYear key={year} year={year} totals={describeTotals(years.filter((totals) => totals.year === year))}>
            <LogRecords label={`Mantenimientos de ${year}`}>
              {ofYear.map((record) => (
                <LogRecord
                  key={record.id}
                  record={record}
                  menu={
                    <Menu
                      trigger={
                        <Button
                          aria-label={`Acciones del mantenimiento ${maintenanceTypeLabel(record.type)} del ${formatCalendarDay(record.service_date, { day: "numeric", month: "long" })}`}
                          variant="quiet"
                          size="icon"
                        >
                          <MoreVertical aria-hidden="true" />
                        </Button>
                      }
                    >
                      <MenuItem onClick={() => dispatchRowAction({ type: "SELECT", action: "editing", row: record })}>
                        <Pencil aria-hidden="true" />
                        Editar
                      </MenuItem>
                      <MenuItem
                        tone="danger"
                        onClick={() => dispatchRowAction({ type: "SELECT", action: "deleting", row: record })}
                      >
                        <Trash2 aria-hidden="true" />
                        Eliminar
                      </MenuItem>
                    </Menu>
                  }
                />
              ))}
            </LogRecords>
          </LogYear>
        ))}
      </MaintenanceLog>

      {rowAction.status === "editing" && (
        <EditMaintenanceDialog
          record={rowAction.row}
          vehicleId={vehicleId}
          open
          onOpenChange={(open) => !open && dispatchRowAction({ type: "CLEAR", action: "editing" })}
        />
      )}
      {rowAction.status === "deleting" && (
        <DeleteMaintenanceDialog
          record={rowAction.row}
          open
          onOpenChange={(open) => !open && dispatchRowAction({ type: "CLEAR", action: "deleting" })}
        />
      )}
    </>
  )
}
