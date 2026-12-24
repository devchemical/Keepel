"use client"

import type { CSSProperties } from "react"
import { ViewSection } from "@/components/layout/view"
import { useData } from "@/contexts"
import { formatCalendarDay } from "@/lib/data/calendar-day"
import { monthlySpending } from "@/lib/data/maintenance-activity"
import { formatCount, formatCurrency } from "@/lib/formatters"
import styles from "./monthly-spending.module.css"

/** What maintenance costs, month by month of the current year. */
export function MonthlySpending({ today }: { today: string }) {
  const { activity, totals, vehicles } = useData()
  const year = Number(today.slice(0, 4))
  const listed = new Set(vehicles.map(({ id }) => id))
  const months = monthlySpending(
    activity.filter(({ vehicle_id }) => listed.has(vehicle_id)),
    year
  )
  const top = Math.max(...months)
  const sum = months.reduce((total, amount) => total + Math.round(amount * 100), 0) / 100

  return (
    <ViewSection
      title={`Gasto de ${year}`}
      // Without totals, a write is confirmed and the figures of before it are no longer true.
      aside={<p className={styles.total}>{formatCurrency(totals && sum)}</p>}
    >
      <ol role="list" aria-label={`Gasto por mes de ${year}`} className={styles.months}>
        {months.map((amount, index) => {
          const month = formatCalendarDay(`${today.slice(0, 4)}-${String(index + 1).padStart(2, "0")}-01`, {
            month: "long",
          })
          return (
            <li
              key={month}
              data-top={(amount > 0 && amount === top) || undefined}
              className={styles.month}
              style={{ "--share": top > 0 ? amount / top : 0 } as CSSProperties}
            >
              <span className="sr-only">
                {month}: {formatCurrency(amount)}
              </span>
              <span aria-hidden="true" className={styles.bar} />
              <span aria-hidden="true">{month.charAt(0).toUpperCase()}</span>
              <span aria-hidden="true" className={styles.amount}>
                {formatCurrency(amount)}
              </span>
            </li>
          )
        })}
      </ol>
      <p className={styles.ever}>
        En total,{" "}
        {totals ? `${formatCurrency(totals.total_cost)} en ${formatCount(totals.record_count, "mantenimiento")}` : "—"}.
      </p>
    </ViewSection>
  )
}
