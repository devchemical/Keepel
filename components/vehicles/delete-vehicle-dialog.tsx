"use client"

import { OperationRecovery } from "@/components/data/operation-recovery"
import { useData } from "@/contexts"
import { useEditor } from "@/hooks/use-editor"
import { Button } from "@/components/ui/button"
import { Dialog, DialogActions } from "@/components/ui/dialog"
import { FormError, Notice } from "@/components/ui/notice"

interface Vehicle {
  id: string
  make: string
  model: string
  year: number
}

interface DeleteVehicleDialogProps {
  vehicle: Vehicle
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function DeleteVehicleDialog({ vehicle, open, onOpenChange }: DeleteVehicleDialogProps) {
  const { deleteVehicle } = useData()

  const editor = useEditor({
    kind: "crud",
    action: "vehicle.delete",
    open,
    onOpenChange,
  })
  const handleDelete = () => void editor.submit(() => ({ send: () => deleteVehicle(vehicle.id) }))

  return (
    <Dialog
      open={editor.open}
      onOpenChange={editor.setOpen}
      size="small"
      title="Eliminar Vehículo"
      description={
        <>
          ¿Estás seguro de que deseas eliminar el vehículo{" "}
          <span className="font-semibold">
            {vehicle.make} {vehicle.model} {vehicle.year}
          </span>
          ?
        </>
      }
      data-editor-state={editor.state.status}
    >
      <Notice tone="danger">
        <strong>Advertencia:</strong> Esta acción eliminará permanentemente el vehículo y todos sus registros de
        mantenimiento asociados. Esta acción no se puede deshacer.
      </Notice>

      <OperationRecovery ownedOperationId={editor.ownedOperationId} />
      {editor.error && <FormError>{editor.error}</FormError>}

      <DialogActions>
        <Button type="button" variant="secondary" disabled={editor.submitting} onClick={() => editor.setOpen(false)}>
          Cancelar
        </Button>
        <Button onClick={handleDelete} disabled={editor.frozen} pending={editor.submitting} variant="danger">
          Eliminar Vehículo
        </Button>
      </DialogActions>
    </Dialog>
  )
}
