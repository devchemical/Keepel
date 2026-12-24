import type { ComponentProps } from "react"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

interface AuthFieldProps extends Omit<ComponentProps<typeof Input>, "id" | "name"> {
  name: string
  label: string
  invalid?: boolean
  /** How to fix the field; shown under it and announced with it. */
  error?: string
}

export function AuthField({ name, label, invalid, error, ...props }: AuthFieldProps) {
  const errorId = `${name}-error`

  return (
    <div className="grid gap-2">
      <Label htmlFor={name} className="text-foreground">
        {label}
      </Label>
      <Input
        id={name}
        name={name}
        required
        aria-invalid={invalid || error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        {...props}
      />
      {error && (
        <p id={errorId} className="text-on-danger-soft text-sm">
          {error}
        </p>
      )}
    </div>
  )
}
