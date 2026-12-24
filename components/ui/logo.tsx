import styles from "./logo.module.css"

/** Decorative: every use sits next to the name of the product or inside a link that carries it. */
export function Logo({ width }: { width: number }) {
  return <span aria-hidden="true" className={styles.logo} style={{ width }} />
}
