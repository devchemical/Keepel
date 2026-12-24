"use client"

import { useState, type FormEvent } from "react"
import { OperationRecovery } from "@/components/data/operation-recovery"
import { useData } from "@/contexts"
import { Button } from "@/components/ui/button"
import { DialogActions } from "@/components/ui/dialog"
import { Field, FieldGroup, FieldRow, Input, Select, Textarea } from "@/components/ui/field"
import { FormError } from "@/components/ui/notice"
import { useEditor } from "@/hooks/use-editor"
import { scheduledServiceSchema } from "@/lib/data/scheduled-command"
import { MaintenanceTypeOptions, NOTES_PRIVACY_HINT } from "./maintenance-fields"
import styles from "./maintenance-forms.module.css"

const EMPTY_DRAFT = { type: "", description: "", scheduled_date: "", scheduled_mileage: "", notes: "" }

interface NewForecastOptions {
  vehicleId: string | null
  open: boolean
  onOpenChange(open: boolean): void
  onConfirmed?(): void
}

/** Draft and submission of a new forecast. Lives outside the dialog so that closing it loses nothing. */
export function useNewForecast({ vehicleId: chosenVehicleId, open, onOpenChange, onConfirmed }: NewForecastOptions) {
  const { createScheduledService, pendingOperations } = useData()
  const [draft, setDraft] = useState(EMPTY_DRAFT)
  const reset = () => setDraft(EMPTY_DRAFT)

  const editor = useEditor({
    kind: "crud",
    action: "schedule.create",
    open,
    onOpenChange,
    onConfirmed() {
      reset()
      onConfirmed?.()
    },
  })
  const pending = pendingOperations.find(({ command }) => command.operationId === editor.ownedOperationId)?.command
  const vehicleId = pending?.action === "schedule.create" ? pending.values.vehicle_id : chosenVehicleId

  const save = () =>
    editor.submit(() => {
      if (!vehicleId) return { validationError: "Elige el vehículo." }
      const parsed = scheduledServiceSchema.safeParse(draft)
      if (!parsed.success)
        return { validationError: "Elige qué toca hacer e indica una fecha o unos kilómetros válidos." }
      return { send: () => createScheduledService(vehicleId, parsed.data) }
    })

  return {
    editor,
    draft,
    vehicleId,
    locked: editor.frozen || editor.submitting,
    change: (values: Partial<typeof EMPTY_DRAFT>) => setDraft((current) => ({ ...current, ...values })),
    reset,
    save,
  }
}

export type ForecastDraft = typeof EMPTY_DRAFT

interface ForecastFieldsProps {
  draft: ForecastDraft
  onChange(values: Partial<ForecastDraft>): void
}

/** What is asked of a forecast, whether new or being edited. */
export function ForecastFields({ draft, onChange }: ForecastFieldsProps) {
  return (
    <>
      <Field label="Qué toca hacer">
        <Select value={draft.type} onValueChange={(type) => onChange({ type })} placeholder="Elige el trabajo">
          <MaintenanceTypeOptions />
        </Select>
      </Field>
      <div className={styles.due}>
        <FieldRow compact>
          <Field label="Fecha">
            <Input
              type="date"
              value={draft.scheduled_date}
              onChange={(event) => onChange({ scheduled_date: event.target.value })}
            />
          </Field>
          <Field label="Kilómetros">
            <Input
              type="number"
              value={draft.scheduled_mileage}
              onChange={(event) => onChange({ scheduled_mileage: event.target.value })}
            />
          </Field>
        </FieldRow>
        <p className={styles.dueHint}>Rellena al menos uno de los dos. Vence con lo que llegue antes.</p>
      </div>
      <Field label="Detalle" hint="Opcional. Dará nombre a la previsión.">
        <Input value={draft.description} onChange={(event) => onChange({ description: event.target.value })} />
      </Field>
      <Field label="Notas" hint={NOTES_PRIVACY_HINT}>
        <Textarea rows={2} value={draft.notes} onChange={(event) => onChange({ notes: event.target.value })} />
      </Field>
    </>
  )
}

export function ForecastForm({ form }: { form: ReturnType<typeof useNewForecast> }) {
  const { editor, draft, change, locked } = form

  const submit = (event: FormEvent) => {
    event.preventDefault()
    void form.save()
  }

  return (
    <form onSubmit={submit} data-editor-state={editor.state.status}>
      <OperationRecovery ownedOperationId={editor.ownedOperationId} />
      <FieldGroup disabled={locked}>
        <ForecastFields draft={draft} onChange={change} />
      </FieldGroup>

      {editor.error && <FormError>{editor.error}</FormError>}
      <DialogActions>
        <Button type="button" variant="secondary" disabled={editor.submitting} onClick={() => editor.setOpen(false)}>
          Cancelar
        </Button>
        <Button type="submit" disabled={editor.frozen} pending={editor.submitting}>
          {editor.submitting ? "Guardando…" : "Guardar previsión"}
        </Button>
      </DialogActions>
    </form>
  )
}
