"use client"

import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"

interface CancelForecastDialogProps {
  forecastName: string
  open: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: () => void
}

export function CancelForecastDialog({ forecastName, open, onOpenChange, onConfirm }: CancelForecastDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[400px]">
        <DialogHeader>
          <DialogTitle>Cancelar previsión</DialogTitle>
          <DialogDescription>
            La previsión <span className="font-semibold">{forecastName}</span> dejará de aparecer en tus avisos. No se
            puede recuperar.
          </DialogDescription>
        </DialogHeader>
        <div className="flex gap-2 pt-4">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} className="flex-1">
            Volver
          </Button>
          <Button type="button" variant="destructive" onClick={onConfirm} className="flex-1">
            Cancelar previsión
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
