"use client"

import { useEffect, useState } from "react"
import { Dialog } from "@/components/ui/dialog"
import { useData, type Vehicle } from "@/contexts"
import { useEditor } from "@/hooks/use-editor"
import { vehicleValuesSchema } from "@/lib/data/data-command"
import { INVALID_VEHICLE, vehicleDraft, VehicleForm } from "./vehicle-form"

interface EditVehicleDialogProps {
  vehicle: Vehicle
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function EditVehicleDialog({ vehicle, open, onOpenChange }: EditVehicleDialogProps) {
  const { updateVehicle } = useData()
  const [draft, setDraft] = useState(() => vehicleDraft(vehicle))
  useEffect(() => setDraft(vehicleDraft(vehicle)), [vehicle])

  const editor = useEditor({ kind: "crud", action: "vehicle.update", open, onOpenChange })
  const save = () =>
    void editor.submit(() => {
      const parsed = vehicleValuesSchema.safeParse(draft)
      if (!parsed.success) return { validationError: INVALID_VEHICLE }
      return { send: () => updateVehicle(vehicle.id, parsed.data) }
    })

  return (
    <Dialog open={editor.open} onOpenChange={editor.setOpen} title="Editar vehículo">
      <VehicleForm draft={draft} onChange={setDraft} editor={editor} onSubmit={save} submitLabel="Guardar cambios" />
    </Dialog>
  )
}
