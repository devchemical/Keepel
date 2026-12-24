"use client"

import { Button, ButtonLink } from "@/components/ui/button"
import { Car, Plus } from "lucide-react"
import { DashboardStats } from "@/components/dashboard/dashboard-stats"
import { RecentActivity } from "@/components/dashboard/recent-activity"
import { UpcomingMaintenance } from "@/components/dashboard/upcoming-maintenance"
import { useAddMaintenance } from "@/components/maintenance/add-maintenance"
import { VehicleOverview } from "@/components/dashboard/vehicle-overview"
import { DashboardSkeleton } from "@/components/skeletons/dashboard-skeleton"
import { localToday } from "@/lib/data/calendar-day"
import { selectLaterScheduledServices, selectScheduledServices } from "@/lib/data/scheduled-services"
import type { MaintenanceRecord, ScheduledService, Vehicle } from "@/contexts"

interface DashboardProps {
  vehicles: Vehicle[]
  maintenanceRecords: MaintenanceRecord[]
  upcomingMaintenance: ScheduledService[]
  isLoading?: boolean
}

export function Dashboard({ vehicles, maintenanceRecords, upcomingMaintenance, isLoading }: DashboardProps) {
  const addMaintenance = useAddMaintenance()
  if (isLoading) {
    return <DashboardSkeleton />
  }

  const today = localToday()
  const reminders = selectScheduledServices(upcomingMaintenance, today)
  const laterForecasts = selectLaterScheduledServices(upcomingMaintenance, today)

  return (
    <div className="container mx-auto px-4 py-8">
      {/* Welcome Section */}
      <div className="mb-10">
        <h2 className="text-foreground mb-2 text-3xl font-semibold tracking-tight">Panel de Control</h2>
        <p className="text-muted-foreground leading-relaxed">Resumen de tus vehículos y mantenimientos</p>
      </div>

      {/* Quick Actions */}
      <div className="mb-10 flex flex-wrap gap-3">
        {/* On a phone, the floating bar already has it. */}
        <div className="max-sm:hidden">
          <Button aria-haspopup="dialog" onClick={addMaintenance}>
            <Plus aria-hidden="true" />
            Añadir mantenimiento
          </Button>
        </div>
        <ButtonLink variant="secondary" href="/vehicles">
          <Car />
          Agregar Vehículo
        </ButtonLink>
      </div>

      {/* Dashboard Stats */}
      <DashboardStats vehicles={vehicles} reminderCount={reminders.length} isLoading={isLoading} />

      {/* Main Content Grid */}
      <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-3">
        {/* Left Column - Vehicle Overview */}
        <div className="min-w-0 space-y-8 lg:col-span-2">
          <VehicleOverview vehicles={vehicles} isLoading={isLoading} />
          <RecentActivity maintenanceRecords={maintenanceRecords} isLoading={isLoading} />
        </div>

        {/* Right Column - Upcoming Maintenance */}
        <div className="min-w-0 space-y-8">
          <UpcomingMaintenance
            upcomingMaintenance={reminders}
            laterMaintenance={laterForecasts}
            isLoading={isLoading}
          />
        </div>
      </div>
    </div>
  )
}
