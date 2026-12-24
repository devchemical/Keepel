"use client"

import { maintenanceTypeLabel } from "@/lib/data/maintenance-types"

/* eslint-disable react/no-array-index-key, unicorn/consistent-function-scoping -- Static skeleton placeholders have no ids; formatters stay near usage for readability. */

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button, ButtonLink } from "@/components/ui/button"
import { useAddMaintenance } from "@/components/maintenance/add-maintenance"
import { Skeleton } from "@/components/ui/skeleton"
import { Activity, Car } from "lucide-react"
import { formatShortDate, formatCurrency } from "@/lib/formatters"

interface MaintenanceRecord {
  id: string
  type: string
  cost?: number | null
  service_date: string
  vehicles?: {
    make: string
    model: string
    year: number
  }
}

interface RecentActivityProps {
  maintenanceRecords: MaintenanceRecord[]
  isLoading?: boolean
}

export function RecentActivity({ maintenanceRecords, isLoading }: RecentActivityProps) {
  const addMaintenance = useAddMaintenance()
  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Skeleton className="h-5 w-5 rounded-full" />
              <Skeleton className="h-5 w-36" />
            </div>
            <Skeleton className="h-8 w-24" />
          </div>
          <Skeleton className="mt-2 h-4 w-48" />
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="flex items-center gap-4 rounded-xl border p-4">
                <Skeleton className="h-10 w-10 rounded-xl" />
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex items-center gap-2">
                    <Skeleton className="h-4 w-24" />
                    <Skeleton className="h-5 w-16 rounded-md" />
                  </div>
                  <Skeleton className="h-3 w-48" />
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    )
  }

  if (maintenanceRecords.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Activity className="text-primary h-5 w-5" />
            Actividad Reciente
          </CardTitle>
          <CardDescription>No hay actividad reciente</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="py-8 text-center">
            <Activity className="text-muted-foreground mx-auto mb-4 h-12 w-12" />
            <p className="text-muted-foreground mb-6 leading-relaxed">Aún no has registrado ningún mantenimiento</p>
            <Button variant="secondary" aria-haspopup="dialog" onClick={addMaintenance}>
              Añadir mantenimiento
            </Button>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Activity className="text-primary h-5 w-5" />
              Actividad Reciente
            </CardTitle>
            <CardDescription>Últimos {Math.min(maintenanceRecords.length, 5)} mantenimientos</CardDescription>
          </div>
          <ButtonLink size="small" href="/vehicles">
            Ver Todos
          </ButtonLink>
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {maintenanceRecords.slice(0, 5).map((record) => (
            <div
              key={record.id}
              className="border-border bg-card hover:bg-accent flex items-center gap-3 rounded-xl border p-4 transition-colors sm:gap-4"
            >
              <div className="bg-brand-soft shrink-0 rounded-xl p-2.5">
                <Activity className="text-primary h-5 w-5" />
              </div>

              <div className="min-w-0 flex-1">
                <div className="mb-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="text-foreground text-sm font-medium">{maintenanceTypeLabel(record.type)}</span>
                  <Badge>{formatCurrency(record.cost ?? null)}</Badge>
                </div>

                <div className="text-muted-foreground flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                  <Car className="text-muted-foreground h-3.5 w-3.5 shrink-0" />
                  <span>
                    {record.vehicles
                      ? `${record.vehicles.make} ${record.vehicles.model} ${record.vehicles.year}`
                      : "Vehículo no disponible"}
                  </span>
                  <span className="text-muted-foreground">•</span>
                  <span className="whitespace-nowrap">{formatShortDate(record.service_date)}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}
