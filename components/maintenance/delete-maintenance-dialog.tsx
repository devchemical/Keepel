"use client"

import { useEffect, useState } from "react"
import { maintenanceTypeLabel } from "@/lib/data/maintenance-types"
import { completedForecastWarning } from "@/lib/data/scheduled-service-messages"

import { formatDate } from "@/lib/formatters"
import { OperationRecovery } from "@/components/data/operation-recovery"
import { useData } from "@/contexts"
import { useEditor } from "@/hooks/use-editor"
import { Button } from "@/components/ui/button"
import { Dialog, DialogActions } from "@/components/ui/dialog"
import { FormError, Notice } from "@/components/ui/notice"

interface MaintenanceRecord {
  id: string
  type: string
  service_date: string
}

interface DeleteMaintenanceDialogProps {
  record: MaintenanceRecord
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function DeleteMaintenanceDialog({ record, open, onOpenChange }: DeleteMaintenanceDialogProps) {
  const { deleteMaintenance, findCompletedForecast } = useData()
  // The warning belongs to the record it was read for; a failed or pending read shows none.
  const [warning, setWarning] = useState<{ recordId: string; message: string } | null>(null)

  useEffect(() => {
    if (!open) return
    let current = true
    void findCompletedForecast(record.id).then((forecast) => {
      if (current) setWarning(forecast ? { recordId: record.id, message: completedForecastWarning(forecast) } : null)
    })
    return () => {
      current = false
    }
  }, [open, record.id, findCompletedForecast])
  const forecastWarning = open && warning?.recordId === record.id ? warning.message : null

  const editor = useEditor({
    kind: "crud",
    action: "maintenance.delete",
    open,
    onOpenChange,
  })
  const handleDelete = () => void editor.submit(() => ({ send: () => deleteMaintenance(record.id) }))

  return (
    <Dialog
      open={editor.open}
      onOpenChange={editor.setOpen}
      size="small"
      title="Eliminar Registro de Mantenimiento"
      description={
        <>
          ¿Estás seguro de que deseas eliminar el registro de{" "}
          <span className="font-semibold">{maintenanceTypeLabel(record.type)}</span> del{" "}
          {formatDate(record.service_date)}?
        </>
      }
      data-editor-state={editor.state.status}
    >
      <Notice tone="danger">
        <strong>Advertencia:</strong> Esta acción eliminará permanentemente este registro de mantenimiento. Esta acción
        no se puede deshacer.
      </Notice>

      {forecastWarning && (
        <Notice role="note" tone="warn">
          {forecastWarning}
        </Notice>
      )}

      <OperationRecovery ownedOperationId={editor.ownedOperationId} />
      {editor.error && <FormError>{editor.error}</FormError>}

      <DialogActions>
        <Button type="button" variant="secondary" disabled={editor.submitting} onClick={() => editor.setOpen(false)}>
          Cancelar
        </Button>
        <Button onClick={handleDelete} disabled={editor.frozen} pending={editor.submitting} variant="danger">
          {editor.submitting ? "Eliminando..." : "Eliminar Registro"}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
