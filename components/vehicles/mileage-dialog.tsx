"use client"

import { useState, type FormEvent } from "react"
import { OperationRecovery } from "@/components/data/operation-recovery"
import { Button } from "@/components/ui/button"
import { Dialog, DialogActions } from "@/components/ui/dialog"
import { Field, FieldGroup, Input } from "@/components/ui/field"
import { FormError } from "@/components/ui/notice"
import { useData, type Vehicle } from "@/contexts"
import { useEditor } from "@/hooks/use-editor"
import { vehicleValuesSchema } from "@/lib/data/data-command"
import { vehicleDraft } from "./vehicle-form"

interface MileageDialogProps {
  vehicle: Vehicle
  open: boolean
  onOpenChange: (open: boolean) => void
}

/** What changes most often about a vehicle, without going through the rest of its data. */
export function MileageDialog({ vehicle, open, onOpenChange }: MileageDialogProps) {
  const { updateVehicle } = useData()
  const [mileage, setMileage] = useState(vehicle.mileage?.toString() ?? "")
  const editor = useEditor({ kind: "crud", action: "vehicle.update", open, onOpenChange })

  const save = (event: FormEvent) => {
    event.preventDefault()
    void editor.submit(() => {
      const parsed = vehicleValuesSchema.safeParse({ ...vehicleDraft(vehicle), mileage })
      if (!parsed.success) return { validationError: "Indica los kilómetros con un número entero de 0 en adelante." }
      return { send: () => updateVehicle(vehicle.id, parsed.data) }
    })
  }

  return (
    <Dialog open={editor.open} onOpenChange={editor.setOpen} size="small" title="Actualizar kilómetros">
      <form onSubmit={save} data-editor-state={editor.state.status}>
        <OperationRecovery ownedOperationId={editor.ownedOperationId} />
        <FieldGroup disabled={editor.frozen || editor.submitting}>
          <Field label="Kilómetros" hint="Los que marca el cuadro ahora. Con ellos se sabe qué previsiones vencen.">
            <Input
              type="number"
              min={0}
              required
              value={mileage}
              onChange={(event) => setMileage(event.target.value)}
            />
          </Field>
        </FieldGroup>

        {editor.error && <FormError>{editor.error}</FormError>}
        <DialogActions>
          <Button variant="secondary" disabled={editor.submitting} onClick={() => editor.setOpen(false)}>
            Cancelar
          </Button>
          <Button type="submit" disabled={editor.frozen} pending={editor.submitting}>
            Guardar
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}
