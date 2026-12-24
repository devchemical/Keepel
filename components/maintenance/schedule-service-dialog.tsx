"use client"

import type React from "react"

import { useState } from "react"
import { OperationRecovery } from "@/components/data/operation-recovery"
import { useData } from "@/contexts"
import { useEditor } from "@/hooks/use-editor"
import { Button } from "@/components/ui/button"
import { Dialog, DialogActions } from "@/components/ui/dialog"
import { Field, FieldGroup, FieldRow, Input, Select, Textarea } from "@/components/ui/field"
import { FormError, Notice } from "@/components/ui/notice"

import { MAINTENANCE_TYPES as maintenanceTypes } from "@/lib/data/maintenance-types"
import { scheduledServiceSchema } from "@/lib/data/scheduled-command"

interface ScheduleServiceDialogProps {
  vehicleId: string
  open?: boolean
  onOpenChange?: (open: boolean) => void
}

export function ScheduleServiceDialog({ vehicleId, open: controlledOpen, onOpenChange }: ScheduleServiceDialogProps) {
  const { createScheduledService } = useData()

  const [formData, setFormData] = useState({
    type: "",
    description: "",
    scheduled_date: "",
    scheduled_mileage: "",
    notes: "",
  })

  const resetDraft = () =>
    setFormData({
      type: "",
      description: "",
      scheduled_date: "",
      scheduled_mileage: "",
      notes: "",
    })

  const editor = useEditor({
    kind: "crud",
    action: "schedule.create",
    open: controlledOpen,
    onOpenChange,
    onConfirmed: resetDraft,
  })
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    void editor.submit(() => {
      if (!vehicleId) return { validationError: "ID del vehículo no válido" }
      const parsed = scheduledServiceSchema.safeParse(formData)
      if (!parsed.success)
        return {
          validationError: "Indica un tipo válido y al menos una fecha o un kilometraje válido mayor o igual a 0.",
        }
      return { send: () => createScheduledService(vehicleId, parsed.data) }
    })
  }

  return (
    <Dialog
      open={editor.open}
      onOpenChange={editor.setOpen}
      title="Programar Servicio"
      description="Programa un mantenimiento futuro para tu vehículo."
    >
      <form onSubmit={handleSubmit} data-editor-state={editor.state.status}>
        <OperationRecovery ownedOperationId={editor.ownedOperationId} />
        <FieldGroup disabled={editor.frozen || editor.submitting}>
          <Field id="type" label="Tipo de Servicio *">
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

          <Field id="description" label="Descripción">
            <Input
              placeholder="Detalles adicionales del servicio..."
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            />
          </Field>

          <FieldRow>
            <Field id="scheduled_date" label="Fecha Programada">
              <Input
                type="date"
                value={formData.scheduled_date}
                onChange={(e) => setFormData({ ...formData, scheduled_date: e.target.value })}
              />
            </Field>
            <Field id="scheduled_mileage" label="Kilometraje Programado">
              <Input
                type="number"
                placeholder="55000"
                value={formData.scheduled_mileage}
                onChange={(e) => setFormData({ ...formData, scheduled_mileage: e.target.value })}
              />
            </Field>
          </FieldRow>

          <Notice>Indica al menos una fecha o un kilometraje para programar el servicio.</Notice>

          <Field
            id="notes"
            label="Notas"
            hint="Incluye solo información necesaria del vehículo. No introduzcas datos sensibles ni datos personales de terceras personas."
          >
            <Textarea
              placeholder="Información adicional..."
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
              {editor.submitting ? "Programando..." : "Programar Servicio"}
            </Button>
          </DialogActions>
        </FieldGroup>
      </form>
    </Dialog>
  )
}
