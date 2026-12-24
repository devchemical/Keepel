"use client"

import type React from "react"

import { useState, useEffect } from "react"
import { OperationRecovery } from "@/components/data/operation-recovery"
import { useData } from "@/contexts"
import { useEditor } from "@/hooks/use-editor"
import { Button } from "@/components/ui/button"
import { Dialog, DialogActions } from "@/components/ui/dialog"
import { Field, FieldGroup, FieldRow, Input, Select, Textarea } from "@/components/ui/field"
import { FormError, Notice } from "@/components/ui/notice"

import { MAINTENANCE_TYPES as maintenanceTypes } from "@/lib/data/maintenance-types"
import { scheduledServiceSchema } from "@/lib/data/scheduled-command"

interface EditableScheduledService {
  id: string
  type: string
  description?: string | null
  scheduled_date?: string | null
  scheduled_mileage?: number | null
  notes?: string | null
}

interface EditScheduledServiceDialogProps {
  service: EditableScheduledService
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function EditScheduledServiceDialog({ service, open, onOpenChange }: EditScheduledServiceDialogProps) {
  const { updateScheduledService } = useData()

  const [formData, setFormData] = useState({
    type: service.type,
    description: service.description || "",
    scheduled_date: service.scheduled_date || "",
    scheduled_mileage: service.scheduled_mileage?.toString() || "",
    notes: service.notes || "",
  })

  useEffect(() => {
    setFormData({
      type: service.type,
      description: service.description || "",
      scheduled_date: service.scheduled_date || "",
      scheduled_mileage: service.scheduled_mileage?.toString() || "",
      notes: service.notes || "",
    })
  }, [service])

  const editor = useEditor({
    kind: "crud",
    action: "schedule.update",
    open,
    onOpenChange,
  })
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    void editor.submit(() => {
      if (!service?.id) return { validationError: "ID del servicio no válido" }
      const parsed = scheduledServiceSchema.safeParse(formData)
      if (!parsed.success)
        return {
          validationError: "Indica un tipo válido y al menos una fecha o un kilometraje válido mayor o igual a 0.",
        }
      return { send: () => updateScheduledService(service.id, parsed.data) }
    })
  }

  return (
    <Dialog
      open={editor.open}
      onOpenChange={editor.setOpen}
      title="Editar Servicio Programado"
      description="Modifica los detalles del mantenimiento programado."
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

          <Field id="notes" label="Notas">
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
              {editor.submitting ? "Actualizando..." : "Guardar Cambios"}
            </Button>
          </DialogActions>
        </FieldGroup>
      </form>
    </Dialog>
  )
}
