"use client"

import { useState } from "react"
import { Dialog } from "@/components/ui/dialog"
import { useData } from "@/contexts"
import { useEditor } from "@/hooks/use-editor"
import { vehicleValuesSchema } from "@/lib/data/data-command"
import { EMPTY_VEHICLE, INVALID_VEHICLE, VehicleForm } from "./vehicle-form"

interface AddVehicleDialogProps {
  open: boolean
  onOpenChange(open: boolean): void
}

/** Render it where it stays mounted after the first vehicle: the view changes before its write is confirmed. */
export function AddVehicleDialog({ open, onOpenChange }: AddVehicleDialogProps) {
  const { createVehicle } = useData()
  const [draft, setDraft] = useState(EMPTY_VEHICLE)
  const editor = useEditor({
    kind: "crud",
    action: "vehicle.create",
    open,
    onOpenChange,
    onConfirmed: () => setDraft(EMPTY_VEHICLE),
  })
  const save = () =>
    void editor.submit(() => {
      const parsed = vehicleValuesSchema.safeParse(draft)
      if (!parsed.success) return { validationError: INVALID_VEHICLE }
      return { send: () => createVehicle(parsed.data) }
    })

  return (
    <Dialog open={editor.open} onOpenChange={editor.setOpen} title="Añadir vehículo">
      <VehicleForm draft={draft} onChange={setDraft} editor={editor} onSubmit={save} submitLabel="Añadir vehículo" />
    </Dialog>
  )
}
