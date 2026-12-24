"use client"

/* eslint-disable typescript/no-non-null-assertion, unicorn/consistent-function-scoping -- Numeric validations guard non-null assertions; temp id helper stays local. */

import type React from "react"

import { useState } from "react"
import { useData } from "@/contexts"
import { JOURNAL_BATCH_ALERT } from "@/lib/data/operation-messages"
import { useEditor } from "@/hooks/use-editor"
import { Button } from "@/components/ui/button"
import { Dialog, DialogActions, DialogTrigger, type DialogTriggerElement } from "@/components/ui/dialog"
import { Field, FieldGroup, FieldRow, Input, Select, Textarea } from "@/components/ui/field"
import { FormError } from "@/components/ui/notice"
import { Wrench, Plus, X } from "lucide-react"
import { localToday } from "@/lib/data/calendar-day"
import { MAINTENANCE_TYPES as maintenanceTypes } from "@/lib/data/maintenance-types"
import { maintenanceBatchSchema, isEmptyMaintenanceRow } from "@/lib/data/maintenance-validation"
import { maintenanceCommandSchema, type MaintenanceCommand } from "@/lib/data/maintenance-command"
import { isPendingScheduledService } from "@/lib/data/scheduled-service-lifecycle"

interface AddMaintenanceDialogProps {
  /** The button that opens the dialog, when the parent does not control it. */
  children?: DialogTriggerElement
  vehicleId: string
  initialScheduledServiceId?: string
  open?: boolean
  onOpenChange?: (open: boolean) => void
}

interface ServiceItem {
  id: string
  type: string
  description: string
  cost: string
}

export function AddMaintenanceDialog({
  children,
  vehicleId,
  initialScheduledServiceId,
  open: controlledOpen,
  onOpenChange,
}: AddMaintenanceDialogProps) {
  // Usar contextos en lugar de crear cliente directamente
  const {
    createMaintenanceBatch,
    reconcileMaintenanceBatch,
    scheduledServices,
    pendingOperations,
    operationStorageError,
  } = useData()
  const pendingOperation = pendingOperations.find(
    (operation) => operation.command.action === "maintenance.batch"
  )?.command
  const pendingBatch = pendingOperation?.action === "maintenance.batch" ? pendingOperation : null
  const [selectedSchedule, setSelectedSchedule] = useState(initialScheduledServiceId ?? "none")
  const [completionRowId, setCompletionRowId] = useState("")
  const pendingSchedules = scheduledServices.filter(
    (service) => service.vehicle_id === vehicleId && isPendingScheduledService(service.status)
  )

  // Helper para generar IDs temporales compatibles con todos los navegadores
  const generateTempId = () => `${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 11)}`

  // Lista de servicios múltiples
  const [services, setServices] = useState<ServiceItem[]>([
    { id: generateTempId(), type: "", description: "", cost: "" },
  ])

  const [formData, setFormData] = useState({
    mileage: "",
    service_date: localToday(),
    notes: "",
  })

  const displayedForm = pendingBatch
    ? {
        service_date: pendingBatch.batch.service_date,
        mileage: pendingBatch.batch.mileage === null ? "" : String(pendingBatch.batch.mileage),
        notes: pendingBatch.batch.notes ?? "",
      }
    : formData
  const displayedServices = pendingBatch
    ? pendingBatch.batch.services.map((row, index) => ({
        id: `pending-${index}`,
        type: row.type,
        description: row.description ?? "",
        cost: row.cost === null ? "" : String(row.cost),
      }))
    : services

  const displayedSchedule = pendingBatch ? (pendingBatch.completion?.scheduled_service_id ?? "none") : selectedSchedule
  const displayedCompletionRow = pendingBatch?.completion
    ? `pending-${pendingBatch.completion.service_index}`
    : completionRowId || services.find((row) => row.type)?.id || ""

  // Funciones para manejar múltiples servicios
  const addService = () => {
    setServices([...services, { id: generateTempId(), type: "", description: "", cost: "" }])
  }

  const removeService = (id: string) => {
    if (services.length > 1) {
      setServices(services.filter((s) => s.id !== id))
    }
  }

  const updateService = (id: string, field: keyof ServiceItem, value: string) => {
    setServices(services.map((s) => (s.id === id ? { ...s, [field]: value } : s)))
  }

  const resetDraft = () => {
    setServices([{ id: generateTempId(), type: "", description: "", cost: "" }])
    setFormData({ mileage: "", service_date: localToday(), notes: "" })
    setSelectedSchedule("none")
    setCompletionRowId("")
  }

  const editor = useEditor({
    kind: "batch",
    action: "maintenance.batch",
    open: controlledOpen,
    onOpenChange,
    onConfirmed: resetDraft,
  })

  const prepareCommand = (): { validationError: string } | { command: MaintenanceCommand } => {
    if (pendingBatch) return { command: pendingBatch }
    const parsed = maintenanceBatchSchema.safeParse({ ...formData, services })
    if (!parsed.success)
      return {
        validationError: parsed.error.issues
          .map((issue) => {
            const index = issue.path[0] === "services" && typeof issue.path[1] === "number" ? issue.path[1] : null
            return index !== null
              ? `Servicio #${index + 1}: revisa el tipo, la descripción y el costo.`
              : "Revisa la fecha, el kilometraje y los servicios."
          })
          .join(" "),
      }
    const nonemptyRows = services.filter((row) => !isEmptyMaintenanceRow(row))
    const selectedRow = completionRowId || services.find((row) => row.type)?.id
    const envelope = maintenanceCommandSchema.safeParse({
      operationId: crypto.randomUUID(),
      vehicleId,
      today: localToday(),
      batch: parsed.data,
      completion:
        selectedSchedule === "none"
          ? null
          : {
              scheduled_service_id: selectedSchedule,
              service_index: nonemptyRows.findIndex((row) => row.id === selectedRow),
            },
    })
    if (!envelope.success)
      return { validationError: "Selecciona un servicio realizado y una fecha no futura para resolver la previsión." }
    return { command: envelope.data }
  }

  const save = (reconcileOnly = false) =>
    editor.submit(() => {
      const prepared = prepareCommand()
      if ("validationError" in prepared) return prepared
      const { command } = prepared
      return { send: () => (reconcileOnly ? reconcileMaintenanceBatch(command) : createMaintenanceBatch(command)) }
    })

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault()
    void save()
  }

  return (
    <>
      {children && <DialogTrigger onOpen={() => editor.setOpen(true)}>{children}</DialogTrigger>}
      <Dialog
        open={editor.open}
        onOpenChange={editor.setOpen}
        size="large"
        title="Agregar Mantenimiento"
        description="Registra un nuevo servicio o mantenimiento realizado al vehículo."
      >
        {pendingBatch && (
          <p role="status" className="text-sm">
            Operación original pendiente. Vehículo: {pendingBatch.vehicleId}. Referencia: {pendingBatch.operationId}
          </p>
        )}
        <form onSubmit={handleSubmit} data-editor-state={editor.state.status}>
          <FieldGroup disabled={editor.submitting || editor.frozen}>
            {/* Información general */}
            <FieldRow>
              <Field id="service_date" label="Fecha de Servicio *">
                <Input
                  type="date"
                  value={displayedForm.service_date}
                  onChange={(e) => setFormData({ ...formData, service_date: e.target.value })}
                  required
                />
              </Field>
              <Field id="mileage" label="Kilometraje Actual">
                <Input
                  type="number"
                  placeholder="50000"
                  value={displayedForm.mileage}
                  onChange={(e) => setFormData({ ...formData, mileage: e.target.value })}
                />
              </Field>
            </FieldRow>

            {/* Sección de servicios múltiples */}
            <div className="border-border bg-muted/30 space-y-3 rounded-lg border p-3 sm:p-4">
              <div className="flex items-center justify-between">
                <h4 className="text-foreground flex items-center gap-2 text-sm font-semibold">
                  <Wrench className="h-4 w-4" />
                  Servicios
                </h4>
                <Button
                  type="button"
                  size="small"
                  variant="secondary"
                  onClick={addService}
                  className="h-8 gap-1.5 text-xs"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Agregar
                </Button>
              </div>

              {displayedServices.map((service, index) => (
                <div key={service.id} className="border-border bg-card relative space-y-2.5 rounded-md border p-3">
                  {displayedServices.length > 1 && (
                    <Button
                      type="button"
                      size="small"
                      variant="quiet"
                      aria-label={`Quitar servicio ${index + 1}`}
                      onClick={() => removeService(service.id)}
                      className="text-muted-foreground hover:text-on-danger-soft absolute top-1.5 right-1.5 h-6 w-6 p-0"
                    >
                      <X className="h-3.5 w-3.5" />
                    </Button>
                  )}

                  <Field
                    id={`service-type-${service.id}`}
                    label={<>Tipo {displayedServices.length > 1 ? `#${index + 1}` : ""} *</>}
                  >
                    <Select
                      value={service.type}
                      onValueChange={(value) => updateService(service.id, "type", value)}
                      placeholder="Seleccionar tipo"
                    >
                      {maintenanceTypes.map((type) => (
                        <option key={type.value} value={type.value}>
                          {type.label}
                        </option>
                      ))}
                    </Select>
                  </Field>

                  <FieldRow>
                    <Field id={`service-description-${service.id}`} label="Descripción">
                      <Input
                        placeholder="Marca, modelo..."
                        value={service.description}
                        onChange={(e) => updateService(service.id, "description", e.target.value)}
                      />
                    </Field>
                    <Field id={`service-cost-${service.id}`} label="Costo (€)">
                      <Input
                        type="number"
                        step="0.01"
                        placeholder="0.00"
                        value={service.cost}
                        onChange={(e) => updateService(service.id, "cost", e.target.value)}
                      />
                    </Field>
                  </FieldRow>
                </div>
              ))}
            </div>

            <Field
              id="notes"
              label="Notas"
              hint="Incluye solo información necesaria del vehículo. No introduzcas datos sensibles ni datos personales de terceras personas."
            >
              <Textarea
                placeholder="Información adicional..."
                value={displayedForm.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                rows={3}
              />
            </Field>

            {pendingSchedules.length > 0 && (
              <Field id="completion-schedule" label="Resolver una previsión (opcional)">
                <Select value={displayedSchedule} onValueChange={setSelectedSchedule}>
                  <option value="none">Sin resolver previsión</option>
                  {pendingSchedules.map((schedule) => (
                    <option key={schedule.id} value={schedule.id}>
                      {maintenanceTypes.find((type) => type.value === schedule.type)?.label ?? schedule.type}
                      {schedule.scheduled_date ? ` · ${schedule.scheduled_date}` : ""}
                      {schedule.scheduled_mileage !== null && schedule.scheduled_mileage !== undefined
                        ? ` · ${schedule.scheduled_mileage} km`
                        : ""}
                    </option>
                  ))}
                </Select>
              </Field>
            )}
            {pendingSchedules.length > 0 && displayedSchedule !== "none" && (
              <Field id="completion-row" label="Vincular al servicio">
                <Select
                  value={displayedCompletionRow}
                  onValueChange={setCompletionRowId}
                  placeholder="Seleccionar servicio"
                >
                  {displayedServices.map((row, index) =>
                    row.type ? (
                      <option key={row.id} value={row.id}>
                        Servicio #{index + 1}: {maintenanceTypes.find((type) => type.value === row.type)?.label}
                      </option>
                    ) : null
                  )}
                </Select>
              </Field>
            )}
          </FieldGroup>
          {operationStorageError && <p role="alert">{JOURNAL_BATCH_ALERT}</p>}
          {editor.error && <FormError>{editor.error}</FormError>}

          {pendingOperation && !editor.submitting && (
            <Button type="button" variant="secondary" onClick={() => void save(true)}>
              Comprobar resultado
            </Button>
          )}
          <DialogActions>
            <Button
              type="button"
              disabled={editor.submitting}
              variant="secondary"
              onClick={() => editor.setOpen(false)}
            >
              Cancelar
            </Button>
            <Button type="submit" pending={editor.submitting}>
              {editor.submitting
                ? "Guardando..."
                : pendingOperation
                  ? "Reintentar misma operación"
                  : `Agregar ${services.filter((s) => s.type).length > 1 ? "Servicios" : "Mantenimiento"}`}
            </Button>
          </DialogActions>
        </form>
      </Dialog>
    </>
  )
}
