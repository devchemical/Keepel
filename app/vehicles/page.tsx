import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { getCurrentUser } from "@/lib/auth/server"
import { VehiclesScreen } from "@/components/vehicles/vehicles-screen"

export const dynamic = "force-dynamic"
export const metadata: Metadata = { title: "Vehículos - Keepel" }

export default async function VehiclesPage() {
  if (!(await getCurrentUser().catch(() => null))) redirect("/auth/login")
  return <VehiclesScreen />
}
