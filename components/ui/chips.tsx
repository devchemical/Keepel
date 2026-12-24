"use client"

import { useId } from "react"
import styles from "./chips.module.css"

interface ChipsProps<Value extends string> {
  /** What is being filtered, for assistive technology. */
  label: string
  value: Value
  options: { value: Value; label: string }[]
  onValueChange(value: Value): void
}

/** One choice among a few, all in sight: a filter over the list below. */
export function Chips<Value extends string>({ label, value, options, onValueChange }: ChipsProps<Value>) {
  const name = useId()
  return (
    <fieldset className={styles.chips}>
      <legend className="sr-only">{label}</legend>
      {options.map((option) => (
        <label key={option.value} className={styles.chip}>
          <input
            type="radio"
            name={name}
            checked={option.value === value}
            onChange={() => onValueChange(option.value)}
          />
          {option.label}
        </label>
      ))}
    </fieldset>
  )
}
