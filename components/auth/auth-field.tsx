import type { ComponentProps, ReactNode } from "react"
import { Field, Input } from "@/components/ui/field"

interface AuthFieldProps extends Omit<ComponentProps<typeof Input>, "id" | "name"> {
  name: string
  label: string
  invalid?: boolean
  /** How to fix the field; shown under it and announced with it. */
  error?: ReactNode
}

export function AuthField({ name, label, invalid, error, ...props }: AuthFieldProps) {
  return (
    <Field id={name} label={label} invalid={invalid} error={error}>
      <Input name={name} required {...props} />
    </Field>
  )
}
