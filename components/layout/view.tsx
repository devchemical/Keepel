import { useId, type ComponentProps, type ReactNode } from "react"
import { clsx } from "clsx"
import styles from "./view.module.css"

/** The frame of a private view: its width, its margins and the distance between its sections. */
export function View({ className, ...props }: ComponentProps<"div">) {
  return <div {...props} className={clsx(styles.view, className)} />
}

interface ViewHeaderProps {
  /** The only `h1` of the view. */
  title: ReactNode
  description?: ReactNode
  children?: ReactNode
}

/** Title of a view, with its main action at the end. */
export function ViewHeader({ title, description, children }: ViewHeaderProps) {
  return (
    <div className={styles.header}>
      <div className={styles.heading}>
        <h1 className={styles.title}>{title}</h1>
        {description && <p className={styles.lead}>{description}</p>}
      </div>
      {children}
    </div>
  )
}

interface ViewSectionProps {
  title: string
  /** A figure or an action that belongs to the whole section. */
  aside?: ReactNode
  children: ReactNode
}

export function ViewSection({ title, aside, children }: ViewSectionProps) {
  const id = useId()
  return (
    <section aria-labelledby={id} className={styles.section}>
      <header className={styles.sectionHeader}>
        <h2 id={id} className={styles.sectionTitle}>
          {title}
        </h2>
        {aside}
      </header>
      {children}
    </section>
  )
}

/** Shown only where the floating bar is not. */
export function WideOnly({ children }: { children: ReactNode }) {
  return <div className={styles.wideOnly}>{children}</div>
}
