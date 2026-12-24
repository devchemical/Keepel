import type { ComponentProps } from "react"
import { clsx } from "clsx"
import styles from "./badge.module.css"

interface BadgeProps extends ComponentProps<"span"> {
  tone?: "neutral" | "brand" | "warn" | "danger" | "outline"
}

export function Badge({ tone = "neutral", className, ...props }: BadgeProps) {
  return <span {...props} className={clsx(styles.badge, styles[tone], className)} />
}
