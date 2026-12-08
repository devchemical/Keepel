import { redirect } from "next/navigation"
import { getCurrentUser } from "@/lib/auth/server"
import { VehiclesScreen } from "@/components/vehicles/vehicles-screen"

export const dynamic = "force-dynamic"
export default async function VehiclesPage() {
  if (!(await getCurrentUser().catch(() => null))) redirect("/auth/login")
  return <VehiclesScreen />
}
