import type { CSSProperties } from "react"
import styles from "./skeleton.module.css"

interface SkeletonProps {
  width?: string
  height?: string
}

/** Holds the place of something that is loading. The view that uses it says so to assistive technology. */
export function Skeleton({ width, height }: SkeletonProps) {
  return (
    <span
      aria-hidden="true"
      className={styles.block}
      style={{ "--skeleton-width": width, "--skeleton-height": height } as CSSProperties}
    />
  )
}

/** A list that is loading. */
export function SkeletonRows({ count = 4 }: { count?: number }) {
  return (
    <div aria-hidden="true" className={styles.rows}>
      {Array.from({ length: count }, (_, index) => `row-${index}`).map((key) => (
        <div key={key} className={styles.row}>
          <Skeleton width="14rem" height="1.125rem" />
          <Skeleton width="9rem" height="0.875rem" />
        </div>
      ))}
    </div>
  )
}
