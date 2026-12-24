import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { getCurrentUser } from "@/lib/auth/server"
import { VehicleHistoryScreen } from "@/components/maintenance/vehicle-history-screen"

export const metadata: Metadata = { title: "Historial del vehículo - Keepel" }

export default async function VehicleMaintenancePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!(await getCurrentUser().catch(() => null))) redirect("/auth/login")
  return <VehicleHistoryScreen id={id} />
}
