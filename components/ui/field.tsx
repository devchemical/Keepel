"use client"

import { createContext, useContext, useId, useMemo, useState, type ComponentProps, type ReactNode } from "react"
import { clsx } from "clsx"
import { ChevronDown } from "lucide-react"
import styles from "./field.module.css"

interface FieldControl {
  id: string
  describedBy: string | undefined
  invalid: boolean
}

const FieldContext = createContext<FieldControl | null>(null)

interface FieldProps {
  /** Id of the control. Generated when nothing outside the field needs it. */
  id?: string
  label: ReactNode
  hint?: ReactNode
  /** How to fix the field. Shown under it and announced with it. */
  error?: ReactNode
  invalid?: boolean
  children: ReactNode
}

/** A labelled control. The `Input`, `Textarea` or `Select` inside takes its id, description and state from here. */
export function Field({ id: givenId, label, hint, error, invalid = false, children }: FieldProps) {
  const generatedId = useId()
  const id = givenId ?? generatedId
  const describedBy = clsx(hint && `${id}-hint`, error && `${id}-error`) || undefined
  const isInvalid = invalid || Boolean(error)
  const control = useMemo(() => ({ id, describedBy, invalid: isInvalid }), [id, describedBy, isInvalid])

  return (
    <div className={styles.field}>
      <label htmlFor={id} className={styles.label}>
        {label}
      </label>
      <FieldContext value={control}>{children}</FieldContext>
      {hint && (
        <p id={`${id}-hint`} className={styles.hint}>
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className={styles.error}>
          {error}
        </p>
      )}
    </div>
  )
}

function useFieldControl() {
  const field = useContext(FieldContext)
  if (!field) return {}
  return { id: field.id, "aria-describedby": field.describedBy, "aria-invalid": field.invalid || undefined }
}

/** Fields side by side while each has room. With `compact`, for short labels and values, they still fit on a phone. */
export function FieldRow({ compact = false, children }: { compact?: boolean; children: ReactNode }) {
  return <div className={clsx(styles.row, compact && styles.compact)}>{children}</div>
}

/** A stack of fields that are enabled and disabled together. */
export function FieldGroup({ className, ...props }: ComponentProps<"fieldset">) {
  return <fieldset {...props} className={clsx(styles.group, className)} />
}

export function Input({ type, className, ...props }: ComponentProps<"input">) {
  const field = useFieldControl()
  if (type === "password") return <PasswordInput {...field} {...props} className={className} />
  return <input type={type} {...field} {...props} className={clsx(styles.control, className)} />
}

function PasswordInput({ className, ...props }: ComponentProps<"input">) {
  const [isVisible, setIsVisible] = useState(false)
  return (
    <span className={styles.wrapper}>
      <input
        {...props}
        type={isVisible ? "text" : "password"}
        className={clsx(styles.control, styles.password, className)}
      />
      <button
        type="button"
        disabled={props.disabled}
        onClick={() => setIsVisible(!isVisible)}
        className={styles.reveal}
      >
        {isVisible ? "Ocultar" : "Mostrar"}
        <span className="sr-only"> contraseña</span>
      </button>
    </span>
  )
}

export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return <textarea {...useFieldControl()} {...props} className={clsx(styles.control, styles.textarea, className)} />
}

interface SelectProps extends Omit<ComponentProps<"select">, "onChange"> {
  onValueChange(value: string): void
  /** Shown while the value is empty; it cannot be chosen. */
  placeholder?: string
}

/** The browser's own list: on a phone it opens the system picker. Children are `<option>` elements. */
export function Select({ onValueChange, placeholder, className, children, ...props }: SelectProps) {
  return (
    <span className={styles.wrapper}>
      <select
        {...useFieldControl()}
        {...props}
        onChange={(event) => onValueChange(event.target.value)}
        className={clsx(styles.control, styles.select, className)}
      >
        {placeholder && (
          <option value="" disabled hidden>
            {placeholder}
          </option>
        )}
        {children}
      </select>
      <ChevronDown aria-hidden="true" className={styles.chevron} />
    </span>
  )
}
