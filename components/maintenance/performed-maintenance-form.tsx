"use client"

import { useEffect, useState, type FormEvent } from "react"
import { Plus, X } from "lucide-react"
import { useData, type ScheduledService } from "@/contexts"
import { Button } from "@/components/ui/button"
import { DialogActions } from "@/components/ui/dialog"
import { Field, FieldGroup, FieldRow, Input, Select, Textarea } from "@/components/ui/field"
import { FormError, Notice } from "@/components/ui/notice"
import { useEditor } from "@/hooks/use-editor"
import { formatDate, formatMileage } from "@/lib/formatters"
import { localToday } from "@/lib/data/calendar-day"
import { maintenanceCommandSchema, type MaintenanceCommand } from "@/lib/data/maintenance-command"
import { isMaintenanceType, maintenanceTypeLabel } from "@/lib/data/maintenance-types"
import { isEmptyMaintenanceRow, maintenanceBatchSchema } from "@/lib/data/maintenance-validation"
import { JOURNAL_BATCH_ALERT } from "@/lib/data/operation-messages"
import { isPendingScheduledService } from "@/lib/data/scheduled-service-lifecycle"
import { MaintenanceTypeOptions, NOTES_PRIVACY_HINT } from "./maintenance-fields"
import styles from "./maintenance-forms.module.css"

interface Job {
  id: string
  type: string
  description: string
  cost: string
}

interface Draft {
  jobs: Job[]
  /** `null` is today, whatever day it is when the form is read. */
  serviceDate: string | null
  mileage: string
  notes: string
  /** The forecast to complete, always chosen by the person: a matching type never completes one by itself. */
  forecastId: string | null
  /** The job that completes it, when the person says which. */
  completingJobId: string | null
}

let lastJob = 0
const newJob = (type = ""): Job => ({ id: `job-${++lastJob}`, type, description: "", cost: "" })

function newDraft(forecast?: ScheduledService): Draft {
  return {
    jobs: [newJob(isMaintenanceType(forecast?.type) ? forecast.type : "")],
    serviceDate: null,
    mileage: "",
    notes: "",
    forecastId: forecast?.id ?? null,
    completingJobId: null,
  }
}

/** The form of a batch that was sent and never confirmed: it is shown as it was, and cannot change. */
function draftOfPendingBatch({ batch, completion }: MaintenanceCommand): Draft {
  return {
    jobs: batch.services.map((service, index) => ({
      id: `pending-${index}`,
      type: service.type,
      description: service.description ?? "",
      cost: service.cost === null ? "" : String(service.cost),
    })),
    serviceDate: batch.service_date,
    mileage: batch.mileage === null ? "" : String(batch.mileage),
    notes: batch.notes ?? "",
    forecastId: completion?.scheduled_service_id ?? null,
    completingJobId: completion ? `pending-${completion.service_index}` : null,
  }
}

interface PerformedMaintenanceOptions {
  vehicleId: string | null
  /** The forecast this maintenance completes, when the form was opened from it. */
  forecast?: ScheduledService
  open: boolean
  onOpenChange(open: boolean): void
  onConfirmed?(): void
}

/** Draft and submission of maintenance already done. Lives outside the dialog so that closing it loses nothing. */
export function usePerformedMaintenance({
  vehicleId: chosenVehicleId,
  forecast,
  open,
  onOpenChange,
  onConfirmed,
}: PerformedMaintenanceOptions) {
  const {
    createMaintenanceBatch,
    reconcileMaintenanceBatch,
    scheduledServices,
    pendingOperations,
    rejectedOperations,
    operationStorageError,
  } = useData()
  const pendingCommand = pendingOperations.find(({ command }) => command.action === "maintenance.batch")?.command
  const pendingBatch = pendingCommand?.action === "maintenance.batch" ? pendingCommand : null
  const [ownDraft, setDraft] = useState(() => newDraft(forecast))
  const draft = pendingBatch ? draftOfPendingBatch(pendingBatch) : ownDraft
  const vehicleId = pendingBatch?.vehicleId ?? chosenVehicleId
  const reset = () => setDraft(newDraft(forecast))

  const editor = useEditor({
    kind: "batch",
    action: "maintenance.batch",
    open,
    onOpenChange,
    onConfirmed() {
      reset()
      onConfirmed?.()
    },
  })

  const typedJobs = draft.jobs.filter((job) => job.type)
  // The forecast it was opened from is a given; any other is offered once a job matches it.
  const forecasts = scheduledServices.filter(
    (service) =>
      service.vehicle_id === vehicleId &&
      isPendingScheduledService(service.status) &&
      (service.id === forecast?.id || typedJobs.some((job) => job.type === service.type))
  )
  const completing =
    forecasts.find((service) => service.id === draft.forecastId) ??
    // A pending batch may complete a forecast of another type.
    scheduledServices.find((service) => pendingBatch !== null && service.id === draft.forecastId) ??
    null
  const completingJob =
    typedJobs.find((job) => job.id === draft.completingJobId) ??
    typedJobs.find((job) => job.type === completing?.type) ??
    typedJobs[0]

  const prepare = (): { validationError: string } | { command: MaintenanceCommand } => {
    if (pendingBatch) return { command: pendingBatch }
    if (!vehicleId) return { validationError: "Elige el vehículo." }
    const batch = maintenanceBatchSchema.safeParse({
      service_date: draft.serviceDate ?? localToday(),
      mileage: draft.mileage,
      notes: draft.notes,
      services: draft.jobs,
    })
    if (!batch.success) return { validationError: batchErrors(batch.error.issues, draft.jobs.length) }
    const sentJobs = draft.jobs.filter((job) => !isEmptyMaintenanceRow(job))
    const command = maintenanceCommandSchema.safeParse({
      operationId: crypto.randomUUID(),
      vehicleId,
      today: localToday(),
      batch: batch.data,
      completion: completing && {
        scheduled_service_id: completing.id,
        service_index: sentJobs.findIndex((job) => job.id === completingJob?.id),
      },
    })
    if (!command.success)
      return { validationError: "Para completar la previsión, indica un trabajo y una fecha que no sea futura." }
    return { command: command.data }
  }

  const save = async (reconcileOnly = false) => {
    let operationId: string | null = null
    const result = await editor.submit(() => {
      const prepared = prepare()
      if ("validationError" in prepared) return prepared
      const { command } = prepared
      operationId = command.operationId
      return { send: () => (reconcileOnly ? reconcileMaintenanceBatch(command) : createMaintenanceBatch(command)) }
    })
    if (result?.status === "unknown" && !pendingBatch) setUnconfirmedId(operationId)
  }

  // Confirmed later from a recovery panel, the draft it came from must not be left ready to be saved again.
  const [unconfirmedId, setUnconfirmedId] = useState<string | null>(null)
  useEffect(() => {
    if (!unconfirmedId || pendingOperations.some(({ command }) => command.operationId === unconfirmedId)) return
    setUnconfirmedId(null)
    if (!rejectedOperations.includes(unconfirmedId)) setDraft(newDraft(forecast))
  }, [unconfirmedId, pendingOperations, rejectedOperations, forecast])

  return {
    editor,
    draft,
    vehicleId,
    pendingBatch,
    forecast,
    forecasts,
    completing,
    completingJob,
    typedJobs,
    storageError: operationStorageError,
    locked: editor.frozen || editor.submitting,
    change: (values: Partial<Draft>) => setDraft((current) => ({ ...current, ...values })),
    changeJob: (id: string, values: Partial<Job>) =>
      setDraft((current) => ({
        ...current,
        jobs: current.jobs.map((job) => (job.id === id ? { ...job, ...values } : job)),
      })),
    reset,
    save,
  }
}

function batchErrors(issues: { path: PropertyKey[] }[], jobCount: number) {
  const messages = issues.map(({ path: [field, index] }) => {
    if (field !== "services") return "Revisa la fecha y los kilómetros."
    if (typeof index !== "number") return "Elige qué se ha hecho."
    const job = jobCount > 1 ? `Trabajo ${index + 1}: revisa` : "Revisa"
    return `${job} qué se ha hecho, el coste y la pieza.`
  })
  return [...new Set(messages)].join(" ")
}

const forecastWhen = ({ scheduled_date: date, scheduled_mileage: mileage }: ScheduledService) =>
  date ? `del ${formatDate(date)}` : `de los ${formatMileage(mileage ?? null)}`

export function PerformedMaintenanceForm({ form }: { form: ReturnType<typeof usePerformedMaintenance> }) {
  const { editor, draft, pendingBatch, forecast, forecasts, completing, completingJob, typedJobs, locked } = form
  const { change, changeJob } = form
  const several = draft.jobs.length > 1

  const submit = (event: FormEvent) => {
    event.preventDefault()
    void form.save()
  }

  return (
    <form onSubmit={submit} data-editor-state={editor.state.status}>
      {pendingBatch && (
        <Notice role="status">Operación original pendiente. Referencia: {pendingBatch.operationId}</Notice>
      )}
      <FieldGroup disabled={locked}>
        {draft.jobs.map((job, index) => (
          <FieldGroup key={job.id} className={several ? styles.job : undefined}>
            {several && (
              <>
                <legend className={styles.jobName}>Trabajo {index + 1}</legend>
                <Button
                  type="button"
                  variant="quiet"
                  size="icon"
                  className={styles.removeJob}
                  onClick={() => change({ jobs: draft.jobs.filter((other) => other.id !== job.id) })}
                >
                  <X aria-hidden="true" />
                  <span className="sr-only">Quitar trabajo {index + 1}</span>
                </Button>
              </>
            )}
            <Field label="Qué se ha hecho">
              <Select
                value={job.type}
                onValueChange={(type) => changeJob(job.id, { type })}
                placeholder="Elige el trabajo"
              >
                <MaintenanceTypeOptions />
              </Select>
            </Field>
            <FieldRow compact>
              <Field label="Coste (€)">
                <Input
                  type="number"
                  step="0.01"
                  value={job.cost}
                  onChange={(event) => changeJob(job.id, { cost: event.target.value })}
                />
              </Field>
              <Field label="Pieza o marca">
                <Input
                  value={job.description}
                  onChange={(event) => changeJob(job.id, { description: event.target.value })}
                />
              </Field>
            </FieldRow>
          </FieldGroup>
        ))}
        <Button
          type="button"
          variant="quiet"
          size="small"
          className={styles.addJob}
          onClick={() => change({ jobs: [...draft.jobs, newJob()] })}
        >
          <Plus aria-hidden="true" />
          Añadir otro trabajo
        </Button>

        {!forecast &&
          (forecasts.length > 0 ? forecasts : completing ? [completing] : []).map((service) => (
            <label key={service.id} className={styles.completes}>
              <input
                type="checkbox"
                checked={service.id === completing?.id}
                onChange={(event) => change({ forecastId: event.target.checked ? service.id : null })}
              />
              <span>
                Completa la previsión {forecastWhen(service)}
                {forecasts.length > 1 && `: ${service.description || maintenanceTypeLabel(service.type)}`}
              </span>
            </label>
          ))}
        {completing && typedJobs.length > 1 && (
          <Field label="Trabajo que completa la previsión">
            <Select value={completingJob?.id} onValueChange={(completingJobId) => change({ completingJobId })}>
              {typedJobs.map((job) => (
                <option key={job.id} value={job.id}>
                  Trabajo {draft.jobs.indexOf(job) + 1}: {maintenanceTypeLabel(job.type)}
                </option>
              ))}
            </Select>
          </Field>
        )}

        <FieldRow compact>
          <Field label="Fecha">
            <Input
              type="date"
              value={draft.serviceDate ?? localToday()}
              onChange={(event) => change({ serviceDate: event.target.value })}
              required
            />
          </Field>
          <Field label="Kilómetros">
            <Input type="number" value={draft.mileage} onChange={(event) => change({ mileage: event.target.value })} />
          </Field>
        </FieldRow>
        <Field label="Notas" hint={NOTES_PRIVACY_HINT}>
          <Textarea rows={2} value={draft.notes} onChange={(event) => change({ notes: event.target.value })} />
        </Field>
      </FieldGroup>

      {form.storageError && <FormError>{JOURNAL_BATCH_ALERT}</FormError>}
      {editor.error && <FormError>{editor.error}</FormError>}
      {pendingBatch && !editor.submitting && (
        <Button type="button" variant="secondary" onClick={() => void form.save(true)}>
          Comprobar resultado
        </Button>
      )}
      <DialogActions>
        <Button type="button" variant="secondary" disabled={editor.submitting} onClick={() => editor.setOpen(false)}>
          Cancelar
        </Button>
        <Button type="submit" pending={editor.submitting}>
          {editor.submitting ? "Guardando…" : pendingBatch ? "Reintentar misma operación" : "Guardar mantenimiento"}
        </Button>
      </DialogActions>
    </form>
  )
}
