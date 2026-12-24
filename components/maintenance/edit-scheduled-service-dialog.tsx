"use client"

import type React from "react"

import { useState, useEffect } from "react"
import { OperationRecovery } from "@/components/data/operation-recovery"
import { useData } from "@/contexts"
import { useEditor } from "@/hooks/use-editor"
import { Button } from "@/components/ui/button"
import { Dialog, DialogActions } from "@/components/ui/dialog"
import { FieldGroup } from "@/components/ui/field"
import { FormError } from "@/components/ui/notice"

import { ForecastFields } from "./forecast-form"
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
    scheduled_mileage: service.scheduled_mileage?.toString() ?? "",
    notes: service.notes || "",
  })

  useEffect(() => {
    setFormData({
      type: service.type,
      description: service.description || "",
      scheduled_date: service.scheduled_date || "",
      scheduled_mileage: service.scheduled_mileage?.toString() ?? "",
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
      if (!service?.id) return { validationError: "Esta previsión ya no está disponible." }
      const parsed = scheduledServiceSchema.safeParse(formData)
      if (!parsed.success)
        return {
          validationError: "Elige qué toca hacer e indica una fecha o unos kilómetros válidos.",
        }
      return { send: () => updateScheduledService(service.id, parsed.data) }
    })
  }

  return (
    <Dialog open={editor.open} onOpenChange={editor.setOpen} title="Editar previsión">
      <form onSubmit={handleSubmit} data-editor-state={editor.state.status}>
        <OperationRecovery ownedOperationId={editor.ownedOperationId} />
        <FieldGroup disabled={editor.frozen || editor.submitting}>
          <ForecastFields draft={formData} onChange={(values) => setFormData({ ...formData, ...values })} />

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
