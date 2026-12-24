import Link from "next/link"
import type { ComponentProps } from "react"
import { clsx } from "clsx"
import styles from "./text-link.module.css"

/** A link inside a sentence. */
export function TextLink({ className, ...props }: ComponentProps<typeof Link>) {
  return <Link {...props} className={clsx(styles.link, className)} />
}
