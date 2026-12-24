"use client"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import Link from "next/link"
import { Car, Shield, Calendar, BarChart3, CheckCircle } from "lucide-react"

export function LandingPage() {
  return (
    <>
      {/* Hero Section */}
      <section className="container mx-auto px-4 py-20 text-center">
        <div className="mx-auto max-w-4xl">
          <h1 className="text-foreground mb-6 text-4xl leading-tight font-bold text-balance sm:text-5xl">
            Gestiona el cuidado de tu <span className="text-primary">vehículo</span> de manera{" "}
            <span className="text-primary">inteligente</span>
          </h1>
          <p className="text-muted-foreground mx-auto mb-8 max-w-2xl text-xl">
            Apunta cada mantenimiento con su fecha, sus kilómetros y su coste. Keepel te enseña qué está vencido y qué
            viene después.
          </p>
          <div className="flex flex-col justify-center gap-4 sm:flex-row">
            <Button size="lg" asChild className="bg-primary hover:bg-primary/90">
              <Link href="/auth/signup">Comenzar Gratis</Link>
            </Button>
            <Button size="lg" variant="outline" asChild>
              <Link href="/auth/login">Iniciar Sesión</Link>
            </Button>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="container mx-auto px-4 py-16">
        <div className="mb-12 text-center">
          <h2 className="text-foreground mb-4 text-3xl font-bold">Todo lo que necesitas para cuidar tu vehículo</h2>
          <p className="text-muted-foreground text-lg">Herramientas profesionales al alcance de todos</p>
        </div>

        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          <Card className="border-border/50 bg-card/50 backdrop-blur-sm">
            <CardHeader className="text-center">
              <Car className="text-primary mx-auto mb-4 h-12 w-12" />
              <CardTitle className="text-xl">Registro de Vehículos</CardTitle>
            </CardHeader>
            <CardContent>
              <CardDescription className="text-center">
                Reúne todos tus vehículos con su matrícula, su kilometraje y su historial.
              </CardDescription>
            </CardContent>
          </Card>

          <Card className="border-border/50 bg-card/50 backdrop-blur-sm">
            <CardHeader className="text-center">
              <Calendar className="text-primary mx-auto mb-4 h-12 w-12" />
              <CardTitle className="text-xl">Previsiones</CardTitle>
            </CardHeader>
            <CardContent>
              <CardDescription className="text-center">
                Programa un mantenimiento por fecha o por kilómetros y mira al entrar cuáles vencen en 30 días.
              </CardDescription>
            </CardContent>
          </Card>

          <Card className="border-border/50 bg-card/50 backdrop-blur-sm">
            <CardHeader className="text-center">
              <BarChart3 className="text-primary mx-auto mb-4 h-12 w-12" />
              <CardTitle className="text-xl">Gastos</CardTitle>
            </CardHeader>
            <CardContent>
              <CardDescription className="text-center">
                Consulta cuánto has gastado en total y en cada vehículo.
              </CardDescription>
            </CardContent>
          </Card>

          <Card className="border-border/50 bg-card/50 backdrop-blur-sm">
            <CardHeader className="text-center">
              <Shield className="text-primary mx-auto mb-4 h-12 w-12" />
              <CardTitle className="text-xl">Seguridad</CardTitle>
            </CardHeader>
            <CardContent>
              <CardDescription className="text-center">
                Protegemos el acceso con autenticación, conexiones HTTPS y controles por cuenta.
              </CardDescription>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Benefits Section */}
      <section className="container mx-auto px-4 py-16">
        <div className="bg-card/30 rounded-3xl p-4 sm:p-8 lg:p-12">
          <h2 className="text-foreground mb-6 text-3xl font-bold">Beneficios de usar Keepel</h2>
          <div className="grid gap-6 md:grid-cols-2">
            <div className="flex items-start gap-3">
              <CheckCircle className="text-primary mt-0.5 h-6 w-6 flex-shrink-0" />
              <div>
                <h3 className="text-foreground font-semibold">Ahorra dinero</h3>
                <p className="text-muted-foreground">
                  Prevén reparaciones costosas con mantenimiento preventivo oportuno.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <CheckCircle className="text-primary mt-0.5 h-6 w-6 flex-shrink-0" />
              <div>
                <h3 className="text-foreground font-semibold">Prolonga la vida útil</h3>
                <p className="text-muted-foreground">Mantén tu vehículo en óptimas condiciones por más tiempo.</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <CheckCircle className="text-primary mt-0.5 h-6 w-6 flex-shrink-0" />
              <div>
                <h3 className="text-foreground font-semibold">Vende con el historial en la mano</h3>
                <p className="text-muted-foreground">
                  Un historial completo te ayuda a demostrar cómo has cuidado el coche.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <CheckCircle className="text-primary mt-0.5 h-6 w-6 flex-shrink-0" />
              <div>
                <h3 className="text-foreground font-semibold">Tranquilidad total</h3>
                <p className="text-muted-foreground">
                  Los cambios de aceite y las revisiones que tocan, en un solo sitio.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="container mx-auto px-4 py-16">
        <Card className="bg-primary/5 border-primary/20">
          <CardContent className="py-12 text-center">
            <h2 className="text-foreground mb-4 text-3xl font-bold">¿Listo para comenzar?</h2>
            <p className="text-muted-foreground mx-auto mb-8 max-w-2xl text-lg">
              Añade tu primer vehículo y apunta su último mantenimiento.
            </p>
            <Button size="lg" asChild className="bg-primary hover:bg-primary/90">
              <Link href="/auth/signup">Crear Cuenta Gratis</Link>
            </Button>
          </CardContent>
        </Card>
      </section>
    </>
  )
}
