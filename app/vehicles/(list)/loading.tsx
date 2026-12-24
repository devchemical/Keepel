import { View, ViewHeader } from "@/components/layout/view"
import { VehiclesSkeleton } from "@/components/vehicles/vehicles-screen"

export default function VehiclesLoading() {
  return (
    <View>
      <ViewHeader title="Vehículos" />
      <VehiclesSkeleton />
    </View>
  )
}
