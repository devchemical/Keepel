"use client"

import { maintenanceValuesSchema } from "@/lib/data/data-command"
import type React from "react"

import { useState, useEffect } from "react"
import { OperationRecovery } from "@/components/data/operation-recovery"
import { useData } from "@/contexts"
import { useEditor } from "@/hooks/use-editor"
import { Button } from "@/components/ui/button"
import { Dialog, DialogActions } from "@/components/ui/dialog"
import { Field, FieldGroup, FieldRow, Input, Select, Textarea } from "@/components/ui/field"
import { FormError } from "@/components/ui/notice"
import { MaintenanceTypeOptions, NOTES_PRIVACY_HINT } from "./maintenance-fields"

interface MaintenanceRecord {
  id: string
  type: string
  description?: string | null
  cost?: number | null
  mileage?: number | null
  service_date: string
  notes?: string | null
}

interface EditMaintenanceDialogProps {
  record: MaintenanceRecord
  vehicleId: string
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function EditMaintenanceDialog({ record, vehicleId, open, onOpenChange }: EditMaintenanceDialogProps) {
  const { updateMaintenance } = useData()

  const [formData, setFormData] = useState({
    type: record.type,
    description: record.description || "",
    cost: record.cost?.toString() ?? "",
    mileage: record.mileage?.toString() ?? "",
    service_date: record.service_date,
    notes: record.notes || "",
  })

  useEffect(() => {
    setFormData({
      type: record.type,
      description: record.description || "",
      cost: record.cost?.toString() ?? "",
      mileage: record.mileage?.toString() ?? "",
      service_date: record.service_date,
      notes: record.notes || "",
    })
  }, [record])

  const editor = useEditor({
    kind: "crud",
    action: "maintenance.update",
    open,
    onOpenChange,
  })
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    void editor.submit(() => {
      if (!vehicleId) return { validationError: "Vehículo no válido" }
      const parsed = maintenanceValuesSchema.safeParse(formData)
      if (!parsed.success)
        return {
          validationError: "Revisa el trabajo, la fecha, el coste y los kilómetros. Los números van de 0 en adelante.",
        }
      return { send: () => updateMaintenance(record.id, parsed.data) }
    })
  }

  return (
    <Dialog open={editor.open} onOpenChange={editor.setOpen} title="Editar mantenimiento">
      <form onSubmit={handleSubmit} data-editor-state={editor.state.status}>
        <OperationRecovery ownedOperationId={editor.ownedOperationId} />
        <FieldGroup disabled={editor.frozen || editor.submitting}>
          <Field label="Qué se ha hecho">
            <Select value={formData.type} onValueChange={(value) => setFormData({ ...formData, type: value })}>
              <MaintenanceTypeOptions />
            </Select>
          </Field>
          <FieldRow compact>
            <Field label="Coste (€)">
              <Input
                type="number"
                step="0.01"
                value={formData.cost}
                onChange={(e) => setFormData({ ...formData, cost: e.target.value })}
              />
            </Field>
            <Field label="Pieza o marca">
              <Input
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              />
            </Field>
          </FieldRow>
          <FieldRow compact>
            <Field label="Fecha">
              <Input
                type="date"
                value={formData.service_date}
                onChange={(e) => setFormData({ ...formData, service_date: e.target.value })}
                required
              />
            </Field>
            <Field label="Kilómetros">
              <Input
                type="number"
                value={formData.mileage}
                onChange={(e) => setFormData({ ...formData, mileage: e.target.value })}
              />
            </Field>
          </FieldRow>
          <Field label="Notas" hint={NOTES_PRIVACY_HINT}>
            <Textarea
              rows={2}
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
            />
          </Field>

          {editor.error && <FormError>{editor.error}</FormError>}

          <DialogActions>
            <Button
              type="button"
              variant="secondary"
              disabled={editor.submitting}
              onClick={() => editor.setOpen(false)}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={!formData.type} pending={editor.submitting}>
              {editor.submitting ? "Guardando…" : "Guardar cambios"}
            </Button>
          </DialogActions>
        </FieldGroup>
      </form>
    </Dialog>
  )
}
