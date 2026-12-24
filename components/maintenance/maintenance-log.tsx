import type { ReactNode } from "react"
import { clsx } from "clsx"
import { formatCalendarDay } from "@/lib/data/calendar-day"
import { maintenanceTypeLabel } from "@/lib/data/maintenance-types"
import { formatCurrency, formatMileage, formatShortDate } from "@/lib/formatters"
import type { MaintenanceRecord } from "@/contexts"
import styles from "./maintenance-log.module.css"

/** The columns every row of a log lines up with. `brief` is for rows without a menu. */
export function MaintenanceLog({ brief = false, children }: { brief?: boolean; children: ReactNode }) {
  return <div className={clsx(styles.log, brief && styles.brief)}>{children}</div>
}

/** Records under the same year, which their dates then leave out. */
export function LogYear({ year, totals, children }: { year: number; totals: string; children: ReactNode }) {
  return (
    <section aria-label={String(year)} className={styles.year}>
      <header className={styles.yearHeader}>
        <h3>{year}</h3>
        <p>{totals}</p>
      </header>
      {children}
    </section>
  )
}

export function LogRecords({ label, children }: { label: string; children: ReactNode }) {
  return (
    <ul role="list" aria-label={label} className={styles.records}>
      {children}
    </ul>
  )
}

interface LogRecordProps {
  record: Pick<MaintenanceRecord, "service_date" | "type" | "description" | "mileage" | "cost" | "notes" | "vehicles">
  /** The history of one vehicle: dates without the year, every detail and what can be done, or `null` for nothing. */
  menu?: ReactNode
}

export function LogRecord({ record, menu }: LogRecordProps) {
  const { service_date: date, vehicles: vehicle } = record
  const detailed = menu !== undefined
  return (
    <li className={clsx(styles.record, menu && styles.withMenu)}>
      <time dateTime={date} className={styles.date}>
        {detailed ? formatCalendarDay(date, { day: "numeric", month: "short" }) : formatShortDate(date)}
      </time>
      <div className={styles.job}>
        <strong>{maintenanceTypeLabel(record.type)}</strong>
        {detailed ? (
          record.description && <p className={styles.detail}>{record.description}</p>
        ) : (
          <p className={styles.detail}>{vehicle ? `${vehicle.make} ${vehicle.model}` : "Vehículo no disponible"}</p>
        )}
      </div>
      {detailed && <span className={styles.mileage}>{formatMileage(record.mileage)}</span>}
      <span className={styles.cost}>{formatCurrency(record.cost)}</span>
      {menu && <div className={styles.menu}>{menu}</div>}
      {detailed && record.notes && <p className={clsx(styles.detail, styles.note)}>{record.notes}</p>}
    </li>
  )
}
