import { MAINTENANCE_TYPES } from "@/lib/data/maintenance-types"

export const NOTES_PRIVACY_HINT =
  "Opcional. Incluye solo información necesaria del vehículo: ni datos sensibles ni datos personales de terceras personas."

export function MaintenanceTypeOptions() {
  return MAINTENANCE_TYPES.map((type) => (
    <option key={type.value} value={type.value}>
      {type.label}
    </option>
  ))
}
