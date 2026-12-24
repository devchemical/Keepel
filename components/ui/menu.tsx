"use client"

import { cloneElement, useId, useRef, type ComponentProps, type KeyboardEvent, type ReactElement } from "react"
import Link from "next/link"
import { clsx } from "clsx"
import { Check } from "lucide-react"
import styles from "./menu.module.css"

interface MenuProps {
  /** The button that opens the menu and names it. */
  trigger: ReactElement<ComponentProps<"button">>
  children: React.ReactNode
}

/**
 * A menu of actions on the browser's popover: it closes on Escape or on a press outside, and gives focus back to
 * its button. This component adds what the platform leaves out, which is moving between items with the keyboard.
 */
export function Menu({ trigger, children }: MenuProps) {
  const ref = useRef<HTMLDivElement>(null)
  const id = useId()
  const anchor = `--menu-${id.replaceAll(/\W/g, "")}`

  return (
    <>
      {cloneElement(trigger, {
        id: `${id}-trigger`,
        popoverTarget: id,
        "aria-haspopup": "menu",
        style: { anchorName: anchor },
        // Safari does not focus a pressed button, and then the menu would have nowhere to return focus to.
        onClick: (event) => event.currentTarget.focus(),
        onKeyDown: (event) => {
          if (event.key !== "ArrowDown") return
          event.preventDefault()
          ref.current?.showPopover()
        },
      })}
      <div
        ref={ref}
        id={id}
        popover="auto"
        role="menu"
        tabIndex={-1}
        aria-labelledby={`${id}-trigger`}
        style={{ positionAnchor: anchor }}
        className={styles.menu}
        onToggle={(event) => {
          if (event.newState === "open") menuItems(event.currentTarget)[0]?.focus()
        }}
        onKeyDown={moveFocus}
      >
        {children}
      </div>
    </>
  )
}

function menuItems(menu: HTMLElement) {
  return [...menu.querySelectorAll<HTMLElement>('[role^="menuitem"]:not(:disabled)')]
}

function moveFocus(event: KeyboardEvent<HTMLElement>) {
  if (event.key === "Tab") {
    event.currentTarget.hidePopover()
    return
  }
  const items = menuItems(event.currentTarget)
  const current = items.findIndex((item) => item === document.activeElement)
  const next = nextItem(event.key, items, current)
  if (!next) return
  event.preventDefault()
  next.focus()
}

function nextItem(key: string, items: HTMLElement[], current: number) {
  switch (key) {
    case "ArrowDown":
      return items[(current + 1) % items.length]
    case "ArrowUp":
      return items.at(current <= 0 ? -1 : current - 1)
    case "Home":
      return items[0]
    case "End":
      return items.at(-1)
    default: {
      if (key.length !== 1 || key === " ") return undefined
      // A letter goes to the next item that starts with it.
      const following = [...items.slice(current + 1), ...items.slice(0, current + 1)]
      return following.find((item) => item.textContent.trim().toLowerCase().startsWith(key.toLowerCase()))
    }
  }
}

/** Closes before acting: focus is already back on the menu's button when the action opens a dialog. */
function closeMenu(item: HTMLElement) {
  item.closest<HTMLElement>("[popover]")?.hidePopover()
}

interface MenuItemProps extends Omit<ComponentProps<"button">, "role" | "tabIndex"> {
  tone?: "neutral" | "danger"
  /** For an action whose progress is shown in the item itself. */
  keepOpen?: boolean
}

export function MenuItem({ tone = "neutral", keepOpen = false, onClick, className, ...props }: MenuItemProps) {
  return (
    <button
      type="button"
      {...props}
      role="menuitem"
      tabIndex={-1}
      className={clsx(styles.item, tone === "danger" && styles.danger, className)}
      onPointerMove={(event) => event.currentTarget.focus({ preventScroll: true })}
      onClick={(event) => {
        if (!keepOpen) closeMenu(event.currentTarget)
        onClick?.(event)
      }}
    />
  )
}

export function MenuLink({ className, ...props }: Omit<ComponentProps<typeof Link>, "role" | "tabIndex" | "onClick">) {
  return (
    <Link
      {...props}
      role="menuitem"
      tabIndex={-1}
      className={clsx(styles.item, className)}
      onPointerMove={(event) => event.currentTarget.focus({ preventScroll: true })}
      onClick={(event) => closeMenu(event.currentTarget)}
    />
  )
}

interface MenuChoiceProps<Value extends string> {
  /** Names the group, and is shown above it. */
  label: string
  value: Value
  options: readonly { value: Value; label: string }[]
  onValueChange(value: Value): void
}

/** One choice out of a few. The menu stays open, so its effect can be seen and changed again. */
export function MenuChoice<Value extends string>({ label, value, options, onValueChange }: MenuChoiceProps<Value>) {
  return (
    <div role="group" aria-label={label}>
      <MenuLabel aria-hidden="true">{label}</MenuLabel>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="menuitemradio"
          aria-checked={option.value === value}
          tabIndex={-1}
          className={styles.item}
          onPointerMove={(event) => event.currentTarget.focus({ preventScroll: true })}
          onClick={() => onValueChange(option.value)}
        >
          <Check aria-hidden="true" />
          {option.label}
        </button>
      ))}
    </div>
  )
}

export function MenuLabel({ className, ...props }: ComponentProps<"div">) {
  return <div {...props} className={clsx(styles.label, className)} />
}

export function MenuSeparator() {
  return <hr className={styles.separator} />
}
