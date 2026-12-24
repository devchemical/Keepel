import type { ReactNode } from "react"
import { PageTransition } from "@/components/ui/transition"
import styles from "./auth.module.css"

/** What the access pages share: the reason to come in, next to the page itself. */
export function AuthSplit({ children }: { children: ReactNode }) {
  return (
    <div className={styles.split}>
      <div className={styles.aside}>
        <p className={styles.promise}>El historial de tu coche, siempre a mano</p>
        <p>También cuando lo lleves al taller o lo vendas.</p>
      </div>
      {children}
    </div>
  )
}

interface AuthViewProps {
  title: string
  description?: ReactNode
  children: ReactNode
}

export function AuthView({ title, description, children }: AuthViewProps) {
  return (
    <PageTransition>
      <div className={styles.view}>
        <div>
          <h1 className={styles.title}>{title}</h1>
          {description && <p className={styles.lead}>{description}</p>}
        </div>
        {children}
      </div>
    </PageTransition>
  )
}

/** Between two ways to do the same. */
export function AuthSeparator() {
  return <p className={styles.or}>o</p>
}

/** Where to go instead, under the form. */
export function AuthAlternative({ children }: { children: ReactNode }) {
  return <p className={styles.other}>{children}</p>
}
