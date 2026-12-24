import { useId, type ComponentProps, type ReactNode } from "react"
import { clsx } from "clsx"
import { PageTransition, ReflowTransition, SharedTransition } from "@/components/ui/transition"
import styles from "./view.module.css"

/** The frame of a private view: its width, its margins and the distance between its sections. */
export function View({ className, ...props }: ComponentProps<"div">) {
  return (
    <PageTransition>
      <div {...props} className={clsx(styles.view, className)} />
    </PageTransition>
  )
}

interface ViewHeaderProps {
  /** The only `h1` of the view. */
  title: ReactNode
  description?: ReactNode
  /** Of the same title in the view before, from which it comes. */
  transitionName?: string
  children?: ReactNode
}

/** Title of a view, with its main action at the end. */
export function ViewHeader({ title, description, transitionName, children }: ViewHeaderProps) {
  const heading = <h1 className={styles.title}>{title}</h1>
  return (
    <ReflowTransition>
      <div className={styles.header}>
        <div className={styles.heading}>
          {transitionName ? <SharedTransition name={transitionName}>{heading}</SharedTransition> : heading}
          {description && <p className={styles.lead}>{description}</p>}
        </div>
        {children}
      </div>
    </ReflowTransition>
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
    <ReflowTransition>
      <section aria-labelledby={id} className={styles.section}>
        <header className={styles.sectionHeader}>
          <h2 id={id} className={styles.sectionTitle}>
            {title}
          </h2>
          {aside}
        </header>
        {children}
      </section>
    </ReflowTransition>
  )
}

/** Shown only where the floating bar is not. */
export function WideOnly({ children }: { children: ReactNode }) {
  return <div className={styles.wideOnly}>{children}</div>
}
