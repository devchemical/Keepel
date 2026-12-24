import type { ReactNode } from "react"
import { clsx } from "clsx"
import styles from "./message.module.css"

interface MessageProps {
  title: string
  /** What to do next. */
  children: ReactNode
  action?: ReactNode
}

/** Takes the place of a list that has nothing in it yet. */
export function EmptyMessage({ title, children, action }: MessageProps) {
  return (
    <div className={styles.message}>
      <p className={styles.title}>{title}</p>
      <p className={styles.text}>{children}</p>
      {action && <div className={styles.action}>{action}</div>}
    </div>
  )
}

/** Takes the place of a whole view that could not be shown. */
export function PageFailure(props: MessageProps) {
  return (
    <div role="alert">
      <PageMessage {...props} />
    </div>
  )
}

/** All that a page has to say. */
export function PageMessage({ title, children, action }: MessageProps) {
  return (
    <section className={clsx(styles.message, styles.page)}>
      <h1 className={styles.title}>{title}</h1>
      <p className={styles.text}>{children}</p>
      {action && <div className={styles.action}>{action}</div>}
    </section>
  )
}
