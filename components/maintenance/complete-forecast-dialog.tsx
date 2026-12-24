"use client"

import { Dialog } from "@/components/ui/dialog"
import type { ScheduledService } from "@/contexts"
import { PerformedMaintenanceForm, usePerformedMaintenance } from "./performed-maintenance-form"

interface CompleteForecastDialogProps {
  forecast: ScheduledService
  forecastName: string
  open: boolean
  onOpenChange(open: boolean): void
}

/** Records the maintenance that completes one forecast: its vehicle and the link are already known. */
export function CompleteForecastDialog({ forecast, forecastName, open, onOpenChange }: CompleteForecastDialogProps) {
  const form = usePerformedMaintenance({ vehicleId: forecast.vehicle_id, forecast, open, onOpenChange })

  return (
    <Dialog
      open={open}
      onOpenChange={form.editor.setOpen}
      title="Completar previsión"
      description={
        <>
          Registra el mantenimiento que completa <strong>{forecastName}</strong>.
        </>
      }
    >
      <PerformedMaintenanceForm form={form} />
    </Dialog>
  )
}
