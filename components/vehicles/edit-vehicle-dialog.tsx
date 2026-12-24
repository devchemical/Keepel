"use client"

import { vehicleValuesSchema } from "@/lib/data/data-command"
import type React from "react"

import { useState, useEffect } from "react"
import { OperationRecovery } from "@/components/data/operation-recovery"
import { useData } from "@/contexts"
import { useEditor } from "@/hooks/use-editor"
import { Button } from "@/components/ui/button"
import { Dialog, DialogActions } from "@/components/ui/dialog"
import { Field, FieldGroup, FieldRow, Input, Select } from "@/components/ui/field"
import { FormError } from "@/components/ui/notice"

import type { Vehicle } from "@/contexts/DataContext"

interface EditVehicleDialogProps {
  vehicle: Vehicle
  open: boolean
  onOpenChange: (open: boolean) => void
}

const currentYear = new Date().getFullYear()
const years = Array.from({ length: 50 }, (_, i) => currentYear - i)

const colors = [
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
  "Café",
  "Beige",
]

export function EditVehicleDialog({ vehicle, open, onOpenChange }: EditVehicleDialogProps) {
  const { updateVehicle } = useData()

  const [formData, setFormData] = useState({
    make: vehicle.make,
    model: vehicle.model,
    year: vehicle.year.toString(),
    license_plate: vehicle.license_plate || "",
    vin: vehicle.vin || "",
    color: vehicle.color || "",
    mileage: vehicle.mileage?.toString() ?? "",
  })

  useEffect(() => {
    setFormData({
      make: vehicle.make,
      model: vehicle.model,
      year: vehicle.year.toString(),
      license_plate: vehicle.license_plate || "",
      vin: vehicle.vin || "",
      color: vehicle.color || "",
      mileage: vehicle.mileage?.toString() ?? "",
    })
  }, [vehicle])

  const editor = useEditor({
    kind: "crud",
    action: "vehicle.update",
    open,
    onOpenChange,
  })
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    void editor.submit(() => {
      const parsed = vehicleValuesSchema.safeParse(formData)
      if (!parsed.success)
        return { validationError: "Indica marca, modelo, un año válido y kilometraje entero mayor o igual a 0." }
      return { send: () => updateVehicle(vehicle.id, parsed.data) }
    })
  }

  return (
    <Dialog
      open={editor.open}
      onOpenChange={editor.setOpen}
      title="Editar Vehículo"
      description="Actualiza la información de tu vehículo."
    >
      <form onSubmit={handleSubmit} data-editor-state={editor.state.status}>
        <OperationRecovery ownedOperationId={editor.ownedOperationId} />
        <FieldGroup disabled={editor.frozen || editor.submitting}>
          <FieldRow>
            <Field id="make" label="Marca *">
              <Input
                placeholder="Toyota, Honda, Ford..."
                value={formData.make}
                onChange={(e) => setFormData({ ...formData, make: e.target.value })}
                required
              />
            </Field>
            <Field id="model" label="Modelo *">
              <Input
                placeholder="Corolla, Civic, Focus..."
                value={formData.model}
                onChange={(e) => setFormData({ ...formData, model: e.target.value })}
                required
              />
            </Field>
          </FieldRow>

          <FieldRow>
            <Field id="year" label="Año *">
              <Select
                value={formData.year}
                onValueChange={(value) => setFormData({ ...formData, year: value })}
                placeholder="Seleccionar año"
              >
                {years.map((year) => (
                  <option key={year} value={year.toString()}>
                    {year}
                  </option>
                ))}
              </Select>
            </Field>
            <Field id="color" label="Color">
              <Select
                value={formData.color}
                onValueChange={(value) => setFormData({ ...formData, color: value })}
                placeholder="Seleccionar color"
              >
                {colors.map((color) => (
                  <option key={color} value={color}>
                    {color}
                  </option>
                ))}
              </Select>
            </Field>
          </FieldRow>

          <Field id="license_plate" label="Placa">
            <Input
              placeholder="ABC-123"
              value={formData.license_plate}
              onChange={(e) => setFormData({ ...formData, license_plate: e.target.value })}
            />
          </Field>

          <Field id="mileage" label="Kilometraje Actual">
            <Input
              type="number"
              placeholder="50000"
              value={formData.mileage}
              onChange={(e) => setFormData({ ...formData, mileage: e.target.value })}
            />
          </Field>

          <Field id="vin" label="VIN (Opcional)">
            <Input
              placeholder="1HGBH41JXMN109186"
              value={formData.vin}
              onChange={(e) => setFormData({ ...formData, vin: e.target.value })}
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
            <Button type="submit" pending={editor.submitting}>
              Actualizar Vehículo
            </Button>
          </DialogActions>
        </FieldGroup>
      </form>
    </Dialog>
  )
}
