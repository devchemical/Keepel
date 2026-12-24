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
      title="Eliminar vehículo"
      description={
        <>
          Vas a eliminar{" "}
          <strong>
            {vehicle.make} {vehicle.model}
          </strong>
          .
        </>
      }
      data-editor-state={editor.state.status}
    >
      <Notice tone="danger">También se eliminan sus mantenimientos y sus previsiones. No se puede deshacer.</Notice>

      <OperationRecovery ownedOperationId={editor.ownedOperationId} />
      {editor.error && <FormError>{editor.error}</FormError>}

      <DialogActions>
        <Button type="button" variant="secondary" disabled={editor.submitting} onClick={() => editor.setOpen(false)}>
          Cancelar
        </Button>
        <Button onClick={handleDelete} disabled={editor.frozen} pending={editor.submitting} variant="danger">
          Eliminar vehículo
        </Button>
      </DialogActions>
    </Dialog>
  )
}
