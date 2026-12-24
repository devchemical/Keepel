import Link from "next/link"
import type { ComponentProps } from "react"
import { clsx } from "clsx"
import { LoaderCircle } from "lucide-react"
import styles from "./button.module.css"

interface ButtonStyle {
  /** One `primary` per area. `danger` is only for deleting or cancelling for good. */
  variant?: "primary" | "secondary" | "quiet" | "danger"
  size?: "default" | "small" | "icon"
}

/** The look of a button for the few controls that cannot be a `Button` or a `ButtonLink`. */
export function buttonClassName({ variant = "primary", size = "default" }: ButtonStyle = {}, className?: string) {
  return clsx(styles.button, styles[variant], size !== "default" && styles[size], className)
}

interface ButtonProps extends ComponentProps<"button">, ButtonStyle {
  /** Work in progress: shows a spinner and blocks the button. */
  pending?: boolean
}

export function Button({ variant, size, pending = false, disabled, className, children, ...props }: ButtonProps) {
  return (
    <button
      type="button"
      {...props}
      disabled={disabled || pending}
      aria-busy={pending || undefined}
      className={buttonClassName({ variant, size }, className)}
    >
      {pending && <LoaderCircle aria-hidden="true" className={styles.spinner} />}
      {children}
    </button>
  )
}

export function ButtonLink({ variant, size, className, ...props }: ComponentProps<typeof Link> & ButtonStyle) {
  return <Link {...props} className={buttonClassName({ variant, size }, className)} />
}
