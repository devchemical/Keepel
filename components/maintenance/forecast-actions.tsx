"use client"

import { useReducer, useRef, useState } from "react"
import { Check, MoreVertical, Pencil, X } from "lucide-react"
import { toast } from "sonner"
import { CompleteForecastDialog } from "@/components/maintenance/complete-forecast-dialog"
import { EditScheduledServiceDialog } from "@/components/maintenance/edit-scheduled-service-dialog"
import { Button } from "@/components/ui/button"
import { Menu, MenuItem } from "@/components/ui/menu"
import { ToastAction } from "@/components/ui/toast-action"
import { useData, type ScheduledService } from "@/contexts"
import { forecastName } from "@/lib/data/forecast-messages"
import { OPERATION_SUCCESS_MESSAGES, operationMessage } from "@/lib/data/operation-messages"
import { scheduledServiceSchema } from "@/lib/data/scheduled-command"
import { NO_ROW_ACTION, transitionRowAction } from "@/lib/ui/row-action"

/** Time to read the toast, notice the mistake and reach «Deshacer». */
const UNDO_DURATION = 10_000

/** What can be done to each forecast of a list: complete it, edit it or cancel it, and undo that. */
export function useForecastActions() {
  const { cancelScheduledService, createScheduledService } = useData()
  const [rowAction, dispatchRowAction] = useReducer(transitionRowAction<ScheduledService>, NO_ROW_ACTION)
  const [cancellingId, setCancellingId] = useState<string | null>(null)
  /** For what holds the list, with `tabIndex={-1}`: takes focus when the row that had it is gone. */
  const ref = useRef<HTMLDivElement>(null)

  /** A cancelled forecast never changes again: undoing plans the same work anew. */
  const recover = async (service: ScheduledService) => {
    try {
      const values = scheduledServiceSchema.parse({
        type: service.type,
        description: service.description ?? null,
        scheduled_date: service.scheduled_date ?? null,
        scheduled_mileage: service.scheduled_mileage ?? null,
        notes: service.notes ?? null,
      })
      const message = operationMessage("crud", await createScheduledService(service.vehicle_id, values))
      if (message) toast.error(message)
      else toast.success("Previsión recuperada")
    } catch {
      toast.error("No se pudo recuperar la previsión")
    }
  }

  const offerUndo = (service: ScheduledService) => {
    let undone = false
    const id = toast.success(OPERATION_SUCCESS_MESSAGES["schedule.cancel"], {
      duration: UNDO_DURATION,
      action: (
        <ToastAction
          onClick={() => {
            // The toast can still be pressed while it leaves.
            if (undone) return
            undone = true
            toast.dismiss(id)
            // The button that had focus is leaving.
            ref.current?.focus()
            void recover(service)
          }}
        >
          Deshacer
        </ToastAction>
      ),
    })
  }

  const cancel = async (service: ScheduledService) => {
    if (cancellingId) return
    setCancellingId(service.id)
    try {
      const message = operationMessage("crud", await cancelScheduledService(service.id))
      if (message) toast.error(message)
      else {
        offerUndo(service)
        // The cancelled row, and the menu button that had focus, are gone.
        ref.current?.focus()
      }
    } catch {
      toast.error("No se pudo confirmar la cancelación")
    } finally {
      setCancellingId(null)
    }
  }

  const dialogs = (
    <>
      {rowAction.status === "completing" && (
        <CompleteForecastDialog
          forecast={rowAction.row}
          forecastName={forecastName(rowAction.row)}
          open
          onOpenChange={(open) => !open && dispatchRowAction({ type: "CLEAR", action: "completing" })}
        />
      )}
      {rowAction.status === "editing" && (
        <EditScheduledServiceDialog
          service={rowAction.row}
          open
          onOpenChange={(open) => !open && dispatchRowAction({ type: "CLEAR", action: "editing" })}
        />
      )}
    </>
  )

  return {
    ref,
    dialogs,
    actions: {
      disabled: cancellingId !== null,
      complete: (row: ScheduledService) => dispatchRowAction({ type: "SELECT", action: "completing", row }),
      edit: (row: ScheduledService) => dispatchRowAction({ type: "SELECT", action: "editing", row }),
      cancel: (row: ScheduledService) => void cancel(row),
    },
  }
}

export type ForecastActions = ReturnType<typeof useForecastActions>["actions"]

interface ForecastMenuProps {
  service: ScheduledService
  actions: ForecastActions
  /** For a row without a button of its own to complete it. */
  withComplete?: boolean
}

export function ForecastMenu({ service, actions, withComplete = false }: ForecastMenuProps) {
  return (
    <Menu
      trigger={
        <Button variant="quiet" size="icon" aria-label={`Acciones de ${forecastName(service)}`}>
          <MoreVertical aria-hidden="true" />
        </Button>
      }
    >
      {withComplete && (
        <MenuItem disabled={actions.disabled} onClick={() => actions.complete(service)}>
          <Check aria-hidden="true" />
          Completar
        </MenuItem>
      )}
      <MenuItem disabled={actions.disabled} onClick={() => actions.edit(service)}>
        <Pencil aria-hidden="true" />
        Editar
      </MenuItem>
      <MenuItem disabled={actions.disabled} onClick={() => actions.cancel(service)}>
        <X aria-hidden="true" />
        Cancelar previsión
      </MenuItem>
    </Menu>
  )
}
