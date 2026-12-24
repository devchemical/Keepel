import { clsx } from "clsx"
import styles from "./plate.module.css"

/** The number plate that tells two vehicles apart at a glance. */
export function Plate({ value }: { value: string | null }) {
  return <span className={clsx(styles.plate, !value && styles.missing)}>{value ?? "Sin matrícula"}</span>
}
