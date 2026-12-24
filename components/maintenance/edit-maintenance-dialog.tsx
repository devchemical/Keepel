"use client"

import { MAINTENANCE_TYPES as maintenanceTypes } from "@/lib/data/maintenance-types"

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
    cost: record.cost?.toString() || "",
    mileage: record.mileage?.toString() || "",
    service_date: record.service_date,
    notes: record.notes || "",
  })

  useEffect(() => {
    setFormData({
      type: record.type,
      description: record.description || "",
      cost: record.cost?.toString() || "",
      mileage: record.mileage?.toString() || "",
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
          validationError:
            "Revisa el tipo, la fecha, el costo y el kilometraje. Los números deben ser mayores o iguales a 0.",
        }
      return { send: () => updateMaintenance(record.id, parsed.data) }
    })
  }

  return (
    <Dialog
      open={editor.open}
      onOpenChange={editor.setOpen}
      size="large"
      title="Editar Registro de Mantenimiento"
      description="Actualiza la información del registro de mantenimiento."
    >
      <form onSubmit={handleSubmit} data-editor-state={editor.state.status}>
        <OperationRecovery ownedOperationId={editor.ownedOperationId} />
        <FieldGroup disabled={editor.frozen || editor.submitting}>
          <FieldRow>
            <Field id="type" label="Tipo de Mantenimiento *">
              <Select
                value={formData.type}
                onValueChange={(value) => setFormData({ ...formData, type: value })}
                placeholder="Seleccionar tipo"
              >
                {maintenanceTypes.map((type) => (
                  <option key={type.value} value={type.value}>
                    {type.label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field id="service_date" label="Fecha de Servicio *">
              <Input
                type="date"
                value={formData.service_date}
                onChange={(e) => setFormData({ ...formData, service_date: e.target.value })}
                required
              />
            </Field>
          </FieldRow>

          <Field id="description" label="Descripción">
            <Input
              placeholder="Descripción breve del servicio realizado"
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            />
          </Field>

          <FieldRow>
            <Field id="cost" label="Costo (€)">
              <Input
                type="number"
                step="0.01"
                placeholder="0.00"
                value={formData.cost}
                onChange={(e) => setFormData({ ...formData, cost: e.target.value })}
              />
            </Field>
            <Field id="mileage" label="Kilometraje">
              <Input
                type="number"
                placeholder="50000"
                value={formData.mileage}
                onChange={(e) => setFormData({ ...formData, mileage: e.target.value })}
              />
            </Field>
          </FieldRow>

          <Field id="notes" label="Notas Adicionales">
            <Textarea
              placeholder="Cualquier información adicional sobre el servicio..."
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              rows={3}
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
              {editor.submitting ? "Actualizando..." : "Actualizar Mantenimiento"}
            </Button>
          </DialogActions>
        </FieldGroup>
      </form>
    </Dialog>
  )
}
