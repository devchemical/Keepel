"use client"

import type { FormEvent } from "react"
import { OperationRecovery } from "@/components/data/operation-recovery"
import { Button } from "@/components/ui/button"
import { DialogActions } from "@/components/ui/dialog"
import { Field, FieldGroup, FieldRow, Input, Select } from "@/components/ui/field"
import { FormError } from "@/components/ui/notice"
import type { Vehicle } from "@/contexts"
import type { useEditor } from "@/hooks/use-editor"

export const EMPTY_VEHICLE = { make: "", model: "", year: "", license_plate: "", vin: "", color: "", mileage: "" }
export type VehicleDraft = typeof EMPTY_VEHICLE

export const INVALID_VEHICLE = "Indica la marca, el modelo, un año válido y unos kilómetros enteros de 0 en adelante."

export function vehicleDraft(vehicle: Vehicle): VehicleDraft {
  return {
    make: vehicle.make,
    model: vehicle.model,
    year: String(vehicle.year),
    license_plate: vehicle.license_plate ?? "",
    vin: vehicle.vin ?? "",
    color: vehicle.color ?? "",
    mileage: vehicle.mileage?.toString() ?? "",
  }
}

const COLORS = [
  "Blanco",
  "Negro",
  "Gris",
  "Plata",
  "Azul",
  "Rojo",
  "Verde",
  "Amarillo",
  "Naranja",
  "Morado",
  "Marrón",
  "Beige",
]

interface VehicleFormProps {
  draft: VehicleDraft
  onChange(draft: VehicleDraft): void
  editor: ReturnType<typeof useEditor>
  onSubmit(): void
  submitLabel: string
}

export function VehicleForm({ draft, onChange, editor, onSubmit, submitLabel }: VehicleFormProps) {
  const text = (field: keyof VehicleDraft) => ({
    value: draft[field],
    onChange: (event: { target: { value: string } }) => onChange({ ...draft, [field]: event.target.value }),
  })
  const submit = (event: FormEvent) => {
    event.preventDefault()
    onSubmit()
  }
  // A colour saved with another name stays until the person changes it.
  const colors = draft.color && !COLORS.includes(draft.color) ? [draft.color, ...COLORS] : COLORS

  return (
    <form onSubmit={submit} data-editor-state={editor.state.status}>
      <OperationRecovery ownedOperationId={editor.ownedOperationId} />
      <FieldGroup disabled={editor.frozen || editor.submitting}>
        <FieldRow compact>
          <Field label="Marca">
            <Input placeholder="Seat" required {...text("make")} />
          </Field>
          <Field label="Modelo">
            <Input placeholder="León" required {...text("model")} />
          </Field>
        </FieldRow>
        <FieldRow compact>
          <Field label="Año">
            <Input type="number" min={1885} max={new Date().getFullYear() + 1} required {...text("year")} />
          </Field>
          <Field label="Kilómetros">
            <Input type="number" min={0} {...text("mileage")} />
          </Field>
        </FieldRow>
        <FieldRow compact>
          <Field label="Matrícula">
            <Input placeholder="1234 ABC" {...text("license_plate")} />
          </Field>
          <Field label="Color">
            <Select value={draft.color} onValueChange={(color) => onChange({ ...draft, color })}>
              <option value="">Sin indicar</option>
              {colors.map((color) => (
                <option key={color}>{color}</option>
              ))}
            </Select>
          </Field>
        </FieldRow>
        <Field
          label="Número de bastidor (VIN)"
          hint="Opcional. Está en la ficha técnica y en el permiso de circulación."
        >
          <Input {...text("vin")} />
        </Field>
      </FieldGroup>

      {editor.error && <FormError>{editor.error}</FormError>}
      <DialogActions>
        <Button variant="secondary" disabled={editor.submitting} onClick={() => editor.setOpen(false)}>
          Cancelar
        </Button>
        <Button type="submit" disabled={editor.frozen} pending={editor.submitting}>
          {submitLabel}
        </Button>
      </DialogActions>
    </form>
  )
}
