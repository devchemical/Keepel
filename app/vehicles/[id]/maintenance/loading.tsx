import { View } from "@/components/layout/view"
import { VehicleHistorySkeleton } from "@/components/maintenance/vehicle-history-screen"

export default function VehicleMaintenanceLoading() {
  return (
    <View>
      <VehicleHistorySkeleton />
    </View>
  )
}
