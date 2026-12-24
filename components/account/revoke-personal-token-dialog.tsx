"use client"

import { useState, useTransition } from "react"
import { toast } from "sonner"
import { revokePersonalTokenAction } from "@/app/account/tokens/actions"
import { Button } from "@/components/ui/button"
import { Dialog, DialogActions } from "@/components/ui/dialog"
import { FormError, Notice } from "@/components/ui/notice"
import { AUTH_COMMAND_STATUS } from "@/lib/auth/contracts"
import type { PersonalToken } from "@/lib/auth/personal-token"
import { useTokenCommand } from "./use-token-command"

interface RevokePersonalTokenDialogProps {
  token: PersonalToken
  open: boolean
  onOpenChange(open: boolean): void
}

export function RevokePersonalTokenDialog({ token, open, onOpenChange }: RevokePersonalTokenDialogProps) {
  const runCommand = useTokenCommand()
  const [failed, setFailed] = useState(false)
  const [isPending, startTransition] = useTransition()

  const close = () => {
    if (isPending) return
    setFailed(false)
    onOpenChange(false)
  }
  const revoke = () => {
    setFailed(false)
    startTransition(async () => {
      const result = await runCommand(() => revokePersonalTokenAction(token.id))
      if (result?.status === AUTH_COMMAND_STATUS.SUCCESS) {
        onOpenChange(false)
        toast.success("Token revocado.")
      } else if (result) setFailed(true)
    })
  }

  return (
    <Dialog
      open={open}
      onOpenChange={close}
      size="small"
      title="Revocar token"
      description={
        <>
          Lo que use <strong>{token.name}</strong> dejará de entrar en tu cuenta.
        </>
      }
    >
      <Notice tone="danger">No se puede deshacer.</Notice>
      {failed && <FormError>No se pudo revocar el token. Inténtalo de nuevo.</FormError>}
      <DialogActions>
        <Button variant="secondary" disabled={isPending} onClick={close}>
          Cancelar
        </Button>
        <Button variant="danger" pending={isPending} onClick={revoke}>
          {isPending ? "Revocando…" : "Revocar token"}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
