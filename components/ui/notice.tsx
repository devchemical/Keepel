import type { ComponentProps } from "react"
import { clsx } from "clsx"
import styles from "./notice.module.css"

interface NoticeProps extends ComponentProps<"div"> {
  tone?: "neutral" | "warn" | "danger"
}

export function Notice({ tone = "neutral", className, ...props }: NoticeProps) {
  return <div {...props} className={clsx(styles.notice, styles[tone], className)} />
}

/** The inline error of a form or confirmation, announced when it appears. */
export function FormError(props: ComponentProps<"div">) {
  return <Notice role="alert" tone="danger" {...props} />
}
