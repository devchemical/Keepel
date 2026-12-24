"use client"

import { useState } from "react"
import Link from "next/link"
import { Car, User, LogOut, Plus, ChevronDown, Menu as MenuIcon } from "lucide-react"

import { useAuthProjection, useData } from "@/contexts"
import { LogoutControl } from "@/components/auth/logout-control"
import { HeaderUserIdentity } from "@/components/layout/header-user-identity"
import { Button, ButtonLink } from "@/components/ui/button"
import { Menu, MenuItem, MenuLabel, MenuLink, MenuSeparator } from "@/components/ui/menu"
import { Logo } from "@/components/ui/logo"
import { Dialog } from "@/components/ui/dialog"
import { AUTH_STATE_STATUS } from "@/lib/auth/contracts"

export function Header() {
  const authState = useAuthProjection()
  const user = authState.status === AUTH_STATE_STATUS.AUTHENTICATED ? authState.user : null
  const { vehicles } = useData()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  return (
    <header className="border-border/50 bg-card/80 fixed top-0 right-0 left-0 z-50 w-full border-b backdrop-blur-md">
      <div className="container mx-auto flex max-w-full items-center justify-between px-4 py-3 sm:py-4">
        {/* Logo y nombre */}
        <Link href="/" className="flex shrink-0 items-center gap-2 transition-opacity hover:opacity-80">
          <Logo width={41} />
          <span className="text-foreground sr-only text-xl font-semibold tracking-tight min-[360px]:not-sr-only sm:text-2xl">
            Keepel
          </span>
        </Link>

        {/* Navegación del usuario autenticado */}
        {user ? (
          <>
            {/* Desktop Navigation */}
            <div className="hidden items-center gap-3 lg:flex">
              {/* Saludo al usuario */}
              <span className="text-muted-foreground max-w-48 truncate text-sm" title={user.displayName}>
                Hola, {user.displayName}
              </span>

              {/* Dropdown de Vehículos */}
              <Menu
                trigger={
                  <Button variant="quiet" size="small" className="hover:bg-accent cursor-pointer">
                    <Car />
                    Vehículo
                    <ChevronDown className="ml-2 h-4 w-4" />
                  </Button>
                }
              >
                <MenuLink href="/vehicles" className="cursor-pointer">
                  <Car />
                  Ver todos los vehículos
                </MenuLink>
                <MenuLink href="/vehicles" className="cursor-pointer">
                  <Plus />
                  Añadir Vehículo
                </MenuLink>

                {vehicles.length > 0 && (
                  <>
                    <MenuSeparator />
                    <MenuLabel>Mis Vehículos</MenuLabel>
                  </>
                )}

                {vehicles.length > 0 ? (
                  vehicles.map((vehicle) => (
                    <MenuLink key={vehicle.id} href={`/vehicles/${vehicle.id}/maintenance`}>
                      <Car className="text-muted-foreground mr-2 h-4 w-4" />
                      <div className="flex flex-col">
                        <span className="text-sm font-medium">
                          {vehicle.make} {vehicle.model} {vehicle.year}
                        </span>
                        {vehicle.license_plate && (
                          <span className="text-muted-foreground text-xs">{vehicle.license_plate}</span>
                        )}
                      </div>
                    </MenuLink>
                  ))
                ) : (
                  <MenuItem disabled>
                    <span className="text-muted-foreground text-sm">No hay vehículos añadidos</span>
                  </MenuItem>
                )}
              </Menu>
              {/* Dropdown del usuario */}
              <Menu
                trigger={
                  <Button
                    variant="quiet"
                    size="small"
                    aria-label="Abrir menú de usuario"
                    className="hover:bg-accent flex cursor-pointer items-center gap-2"
                  >
                    <div className="bg-brand-soft flex h-8 w-8 items-center justify-center rounded-full">
                      <User className="text-primary h-4 w-4" />
                    </div>
                    <ChevronDown className="h-4 w-4" />
                  </Button>
                }
              >
                <MenuLabel>
                  <HeaderUserIdentity user={user} />
                </MenuLabel>

                <MenuSeparator />

                <LogoutControl className="w-full">
                  {({ isPending }) => (
                    <MenuItem type="submit" keepOpen disabled={isPending}>
                      <LogOut />
                      <span>{isPending ? "Cerrando sesión..." : "Cerrar Sesión"}</span>
                    </MenuItem>
                  )}
                </LogoutControl>
              </Menu>
            </div>

            {/* Mobile Hamburger Menu */}
            <div className="flex items-center gap-2 lg:hidden">
              {/* Hamburger Menu */}
              <Button variant="quiet" size="icon" aria-haspopup="dialog" onClick={() => setMobileMenuOpen(true)}>
                <MenuIcon />
                <span className="sr-only">Abrir menú</span>
              </Button>
              <Dialog open={mobileMenuOpen} onOpenChange={setMobileMenuOpen} placement="right" title="Keepel">
                <div className="mt-8 flex flex-col gap-6">
                  {/* User Info Section */}
                  <div className="border-border flex items-center gap-3 border-b pb-4">
                    <div className="bg-brand-soft flex h-12 w-12 items-center justify-center rounded-full">
                      <User className="text-primary h-6 w-6" />
                    </div>
                    <HeaderUserIdentity user={user} />
                  </div>

                  {/* Vehicles Section */}
                  <div className="space-y-3">
                    <h3 className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">Vehículos</h3>
                    <Link
                      onClick={() => setMobileMenuOpen(false)}
                      href="/vehicles"
                      className="hover:bg-accent flex items-center gap-3 rounded-lg p-3 transition-colors"
                    >
                      <Plus className="text-primary h-5 w-5" />
                      <span className="text-sm font-medium">Añadir Vehículo</span>
                    </Link>

                    {vehicles.length > 0 ? (
                      <div className="space-y-1">
                        {vehicles.map((vehicle) => (
                          <Link
                            key={vehicle.id}
                            onClick={() => setMobileMenuOpen(false)}
                            href={`/vehicles/${vehicle.id}/maintenance`}
                            className="hover:bg-accent flex items-center gap-3 rounded-lg p-3 transition-colors"
                          >
                            <Car className="text-muted-foreground h-5 w-5" />
                            <div className="flex flex-col">
                              <span className="text-sm font-medium">
                                {vehicle.make} {vehicle.model}
                              </span>
                              <span className="text-muted-foreground text-xs">
                                {vehicle.year}
                                {vehicle.license_plate && ` • ${vehicle.license_plate}`}
                              </span>
                            </div>
                          </Link>
                        ))}
                      </div>
                    ) : (
                      <p className="text-muted-foreground px-3 text-sm">No hay vehículos añadidos</p>
                    )}
                  </div>

                  {/* Actions Section */}
                  <div className="border-border mt-auto space-y-2 border-t pt-4">
                    <LogoutControl className="w-full">
                      {({ isPending }) => (
                        <button
                          type="submit"
                          className="hover:bg-danger-soft hover:text-on-danger-soft flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-sm font-medium"
                          disabled={isPending}
                        >
                          <LogOut className="h-5 w-5" />
                          <span>{isPending ? "Cerrando sesión..." : "Cerrar Sesión"}</span>
                        </button>
                      )}
                    </LogoutControl>
                  </div>
                </div>
              </Dialog>
            </div>
          </>
        ) : (
          /* Botones para usuarios no autenticados */
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-4">
            <ButtonLink variant="quiet" size="small" href="/auth/login">
              Iniciar Sesión
            </ButtonLink>
            <ButtonLink size="small" href="/auth/signup">
              Registrarse
            </ButtonLink>
          </div>
        )}
      </div>
    </header>
  )
}
