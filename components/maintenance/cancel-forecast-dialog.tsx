"use client"

import { Button } from "@/components/ui/button"
import { Dialog, DialogActions } from "@/components/ui/dialog"

interface CancelForecastDialogProps {
  forecastName: string
  open: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: () => void
}

export function CancelForecastDialog({ forecastName, open, onOpenChange, onConfirm }: CancelForecastDialogProps) {
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      size="small"
      title="Cancelar previsión"
      description={
        <>
          La previsión <span className="font-semibold">{forecastName}</span> dejará de aparecer en tus avisos. No se
          puede recuperar.
        </>
      }
    >
      <DialogActions>
        <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
          Volver
        </Button>
        <Button type="button" variant="danger" onClick={onConfirm}>
          Cancelar previsión
        </Button>
      </DialogActions>
    </Dialog>
  )
}
