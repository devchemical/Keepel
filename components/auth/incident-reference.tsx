import styles from "./auth.module.css"

/** What to tell support when access itself is failing. */
export function IncidentReference({ reference }: { reference: string }) {
  return (
    <span className={styles.reference}>
      Si el problema persiste, contacta con soporte e indica esta referencia.
      <code>Referencia: {reference}</code>
    </span>
  )
}
