"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Menu, MenuItem } from "@/components/ui/menu"
import { AddMaintenanceDialog } from "@/components/maintenance/add-maintenance-dialog"
import { ScheduleServiceDialog } from "@/components/maintenance/schedule-service-dialog"
import { Plus, Wrench, Calendar } from "lucide-react"

interface MaintenanceActionsDropdownProps {
  vehicleId: string
}

export function MaintenanceActionsDropdown({ vehicleId }: MaintenanceActionsDropdownProps) {
  const [addOpen, setAddOpen] = useState(false)
  const [scheduleOpen, setScheduleOpen] = useState(false)

  return (
    <>
      <Menu
        trigger={
          <Button className="w-full sm:w-auto">
            <Plus />
            Agregar
          </Button>
        }
      >
        <MenuItem onClick={() => setAddOpen(true)}>
          <Wrench />
          Registrar Mantenimiento
        </MenuItem>
        <MenuItem onClick={() => setScheduleOpen(true)}>
          <Calendar />
          Programar Servicio
        </MenuItem>
      </Menu>

      <AddMaintenanceDialog vehicleId={vehicleId} open={addOpen} onOpenChange={setAddOpen} />
      <ScheduleServiceDialog vehicleId={vehicleId} open={scheduleOpen} onOpenChange={setScheduleOpen} />
    </>
  )
}
