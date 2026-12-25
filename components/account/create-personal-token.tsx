"use client"

import { useEffect, useRef, useState, useTransition, type FormEvent } from "react"
import { flushSync } from "react-dom"
import { toast } from "sonner"
import { createPersonalTokenAction } from "@/app/account/tokens/actions"
import { IncidentReference } from "@/components/auth/incident-reference"
import { Button } from "@/components/ui/button"
import { Field, FieldGroup, FieldRow, Input, Select } from "@/components/ui/field"
import { FormError, Notice } from "@/components/ui/notice"
import { AUTH_COMMAND_STATUS, AUTH_ERROR_CODE, type AuthError } from "@/lib/auth/contracts"
import { PERSONAL_TOKEN_DAYS, PERSONAL_TOKEN_LIMIT, PERSONAL_TOKEN_NAME_MAX } from "@/lib/auth/personal-token"
import { useTokenCommand } from "./use-token-command"
import styles from "./personal-tokens.module.css"

const EMPTY = { name: "", permission: "read", days: "90" }
const DAYS_LABELS: Record<(typeof PERSONAL_TOKEN_DAYS)[number], string> = { 30: "30 días", 90: "90 días", 365: "1 año" }
const FULL = `Ya tienes ${PERSONAL_TOKEN_LIMIT} tokens. Revoca uno para crear otro.`

export function CreatePersonalToken({ isFull }: { isFull: boolean }) {
  const runCommand = useTokenCommand()
  const [draft, setDraft] = useState(EMPTY)
  const [nameError, setNameError] = useState<string | null>(null)
  const [error, setError] = useState<AuthError | null>(null)
  const [created, setCreated] = useState<{ name: string; secret: string } | null>(null)
  const [isPending, startTransition] = useTransition()
  const nameRef = useRef<HTMLInputElement>(null)

  if (created) {
    const showForm = () => {
      flushSync(() => setCreated(null))
      // The button that had the focus is gone.
      nameRef.current?.focus()
    }
    return <NewSecret {...created} onDone={showForm} />
  }
  if (isFull) return <Notice tone="warn">{FULL}</Notice>

  const submit = (event: FormEvent) => {
    event.preventDefault()
    setError(null)
    if (!draft.name.trim()) {
      setNameError("Escribe un nombre para reconocerlo después.")
      nameRef.current?.focus()
      return
    }
    startTransition(async () => {
      const result = await runCommand(() => createPersonalTokenAction(draft))
      if (result?.status === AUTH_COMMAND_STATUS.SUCCESS) {
        setCreated({ name: result.data.token.name, secret: result.data.secret })
        setDraft(EMPTY)
      } else if (result) setError(result.error)
    })
  }

  return (
    <form onSubmit={submit} aria-busy={isPending} noValidate className={styles.form}>
      <FieldGroup disabled={isPending}>
        <Field label="Nombre" hint="Dónde lo vas a usar." error={nameError}>
          <Input
            ref={nameRef}
            value={draft.name}
            maxLength={PERSONAL_TOKEN_NAME_MAX}
            placeholder="Claude en el móvil"
            autoComplete="off"
            onChange={(event) => {
              setNameError(null)
              setDraft({ ...draft, name: event.target.value })
            }}
          />
        </Field>
        <FieldRow>
          <Field label="Permiso">
            <Select value={draft.permission} onValueChange={(permission) => setDraft({ ...draft, permission })}>
              <option value="read">Solo leer</option>
              <option value="write">Leer y escribir</option>
            </Select>
          </Field>
          <Field label="Caduca en">
            <Select value={draft.days} onValueChange={(days) => setDraft({ ...draft, days })}>
              {PERSONAL_TOKEN_DAYS.map((days) => (
                <option key={days} value={days}>
                  {DAYS_LABELS[days]}
                </option>
              ))}
            </Select>
          </Field>
        </FieldRow>
      </FieldGroup>
      <CreationError error={error} />
      <Button type="submit" pending={isPending} className={styles.submit}>
        {isPending ? "Creando…" : "Crear token"}
      </Button>
    </form>
  )
}

function CreationError({ error }: { error: AuthError | null }) {
  if (!error) return null
  if (error.code === AUTH_ERROR_CODE.RATE_LIMITED) return <FormError>{FULL}</FormError>
  return (
    <FormError>
      No se pudo crear el token. Inténtalo de nuevo.
      {error.code === AUTH_ERROR_CODE.TEMPORARILY_UNAVAILABLE && <IncidentReference reference={error.reference} />}
    </FormError>
  )
}

interface NewSecretProps {
  name: string
  secret: string
  onDone(): void
}

/** Stays in the page, not in a dialog: a press outside must not lose what cannot be shown again. */
function NewSecret({ name, secret, onDone }: NewSecretProps) {
  const ref = useRef<HTMLInputElement>(null)

  useEffect(() => ref.current?.focus(), [])

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(secret)
      toast.success("Token copiado.")
    } catch {
      ref.current?.select()
      toast.error("No se pudo copiar. Cópialo a mano desde el campo.")
    }
  }

  return (
    <div className={styles.form}>
      <Notice tone="warn">Cópialo ahora: no se volverá a mostrar. Guárdalo como una contraseña.</Notice>
      <Field label={`Token «${name}»`}>
        <Input
          ref={ref}
          readOnly
          value={secret}
          spellCheck={false}
          className={styles.secret}
          onFocus={(event) => event.currentTarget.select()}
        />
      </Field>
      <div className={styles.actions}>
        <Button onClick={() => void copy()}>Copiar token</Button>
        <Button variant="secondary" onClick={onDone}>
          Ya lo he guardado
        </Button>
      </div>
    </div>
  )
}
