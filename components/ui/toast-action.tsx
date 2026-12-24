import type { ComponentProps } from "react"
import styles from "./toast-action.module.css"

/** What can be done about a toast, given as its `action`: Sonner's own button is too small to touch. */
export function ToastAction(props: ComponentProps<"button">) {
  return <button type="button" {...props} className={styles.action} />
}
