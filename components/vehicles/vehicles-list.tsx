"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button, ButtonLink } from "@/components/ui/button"
import { Menu, MenuItem, MenuLink } from "@/components/ui/menu"
import { Car, MoreVertical, Edit, Trash2, Calendar, Gauge } from "lucide-react"
import { EditVehicleDialog } from "./edit-vehicle-dialog"
import { DeleteVehicleDialog } from "./delete-vehicle-dialog"
import { useReducer } from "react"
import { formatMileage } from "@/lib/formatters"
import { VehiclesSkeleton } from "@/components/skeletons/vehicles-skeleton"
import { NO_ROW_ACTION, transitionRowAction } from "@/lib/ui/row-action"

import type { Vehicle } from "@/contexts/DataContext"

interface VehiclesListProps {
  vehicles: Vehicle[]
  isLoading?: boolean
}

export function VehiclesList({ vehicles, isLoading }: VehiclesListProps) {
  const [rowAction, dispatchRowAction] = useReducer(transitionRowAction<Vehicle>, NO_ROW_ACTION)

  if (isLoading) {
    return <VehiclesSkeleton />
  }

  return (
    <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
      {vehicles.map((vehicle) => (
        <Card key={vehicle.id} className="border-border/50">
          <CardHeader className="pb-3">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2">
                <Car className="text-primary h-5 w-5" />
                <CardTitle className="text-foreground text-lg">
                  {vehicle.make} {vehicle.model}
                </CardTitle>
              </div>
              <Menu
                trigger={
                  <Button aria-label={`Acciones de ${vehicle.make} ${vehicle.model}`} variant="quiet" size="icon">
                    <MoreVertical />
                  </Button>
                }
              >
                <MenuItem onClick={() => dispatchRowAction({ type: "SELECT", action: "editing", row: vehicle })}>
                  <Edit />
                  Editar
                </MenuItem>
                <MenuLink href={`/vehicles/${vehicle.id}/maintenance`}>
                  <Calendar />
                  Ver Mantenimientos
                </MenuLink>
                <MenuItem
                  tone="danger"
                  onClick={() => dispatchRowAction({ type: "SELECT", action: "deleting", row: vehicle })}
                >
                  <Trash2 />
                  Eliminar
                </MenuItem>
              </Menu>
            </div>
            <Badge>{vehicle.year}</Badge>
          </CardHeader>
          <CardContent className="space-y-3">
            {vehicle.color && (
              <div className="text-muted-foreground text-sm">
                Color: <span className="text-foreground font-medium">{vehicle.color}</span>
              </div>
            )}

            {vehicle.license_plate && (
              <div className="flex items-center gap-2 text-sm">
                <span className="text-foreground font-medium">Placa:</span>
                <Badge tone="outline">{vehicle.license_plate}</Badge>
              </div>
            )}

            <div className="flex items-center gap-2 text-sm">
              <Gauge className="text-muted-foreground h-4 w-4" />
              <span className="text-muted-foreground">Kilometraje:</span>
              <span className="text-foreground font-medium">{formatMileage(vehicle.mileage)}</span>
            </div>

            {vehicle.vin && (
              <div className="text-muted-foreground text-xs">
                <span className="font-medium">VIN:</span> {vehicle.vin}
              </div>
            )}

            <div className="pt-2">
              <ButtonLink size="small" className="w-full" href={`/vehicles/${vehicle.id}/maintenance`}>
                <Calendar />
                Ver Mantenimientos
              </ButtonLink>
            </div>
          </CardContent>
        </Card>
      ))}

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
    </div>
  )
}
