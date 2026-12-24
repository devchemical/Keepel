"use client"

import {
  cloneElement,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentProps,
  type MouseEvent,
  type ReactElement,
  type ReactNode,
} from "react"
import { createPortal } from "react-dom"
import { clsx } from "clsx"
import { X } from "lucide-react"
import { buttonClassName } from "./button"
import styles from "./dialog.module.css"

/** Matches the media query that turns the dialog into a sheet in dialog.module.css. */
const SHEET_QUERY = "(max-width: 40rem)"

interface DialogProps extends Omit<ComponentProps<"dialog">, "title" | "open"> {
  open: boolean
  /** Asks to close. The owner may refuse by leaving `open` as it is. */
  onOpenChange(open: boolean): void
  title: ReactNode
  description?: ReactNode
  size?: "small" | "medium" | "large"
  /** `left` and `right` are full-height drawers; `center` becomes a bottom sheet on a phone. */
  placement?: "center" | "left" | "right"
}

/**
 * A modal on the browser's own `<dialog>`: the browser keeps focus inside, makes the page inert and gives focus
 * back to the control that had it. Rendered in the body so that a hidden or centred parent cannot affect it.
 */
export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  size = "medium",
  placement = "center",
  className,
  children,
  ...props
}: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const pressedOutside = useRef(false)
  const id = useId()
  // The content outlives `open` while the dialog animates out.
  const [mounted, setMounted] = useState(open)
  const [forcedCloses, setForcedCloses] = useState(0)
  if (open && !mounted) setMounted(true)

  useLayoutEffect(() => {
    const dialog = ref.current
    if (!open || !dialog) return
    dialog.showModal()
    // Focusing the first field of a sheet would open the on-screen keyboard over it.
    if (placement === "center" && window.matchMedia(SHEET_QUERY).matches) dialog.focus()
    return () => dialog.close()
  }, [open, placement, forcedCloses])

  useEffect(() => {
    if (open || !mounted) return
    let current = true
    const animations = ref.current?.getAnimations() ?? []
    void Promise.allSettled(animations.map((animation) => animation.finished)).then(() => {
      if (current) setMounted(false)
    })
    return () => {
      current = false
    }
  }, [open, mounted])

  if (!mounted) return null

  return createPortal(
    <dialog
      {...props}
      ref={ref}
      tabIndex={-1}
      aria-labelledby={`${id}-title`}
      aria-describedby={description ? `${id}-description` : undefined}
      className={clsx(styles.dialog, styles[size], placement !== "center" && styles[placement], className)}
      onCancel={(event) => {
        if (event.target !== event.currentTarget) return
        event.preventDefault()
        onOpenChange(false)
      }}
      onClose={(event) => {
        // The browser may close it without asking, for example on a second Escape. If the owner refuses, it reopens.
        if (event.target !== event.currentTarget || !open || event.currentTarget.open) return
        onOpenChange(false)
        setForcedCloses((count) => count + 1)
      }}
      onPointerDown={(event) => {
        pressedOutside.current = isOutside(event)
      }}
      onClick={(event) => {
        if (pressedOutside.current && isOutside(event)) onOpenChange(false)
      }}
    >
      <header className={styles.header}>
        <h2 id={`${id}-title`} className={styles.title}>
          {title}
        </h2>
        {description && (
          <p id={`${id}-description`} className={styles.description}>
            {description}
          </p>
        )}
      </header>
      {children}
      {/* Last in the document so that the first field, and not this button, takes focus. */}
      <button
        type="button"
        onClick={() => onOpenChange(false)}
        className={buttonClassName({ variant: "quiet", size: "icon" }, styles.close)}
      >
        <X aria-hidden="true" />
        <span className="sr-only">Cerrar</span>
      </button>
    </dialog>,
    document.body
  )
}

/** The backdrop belongs to the dialog, so a click there has the dialog as its target. */
function isOutside(event: MouseEvent<HTMLDialogElement>) {
  if (event.target !== event.currentTarget) return false
  const box = event.currentTarget.getBoundingClientRect()
  return event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom
}

/**
 * The buttons that end a dialog: first the way out, last the main action. With `equal` no option stands out, as
 * consent requires.
 */
export function DialogActions({ equal = false, children }: { equal?: boolean; children: ReactNode }) {
  return <div className={equal ? styles.choices : styles.actions}>{children}</div>
}

export type DialogTriggerElement = ReactElement<ComponentProps<"button">>

/** Makes the button given by the parent open the dialog. */
export function DialogTrigger({ children, onOpen }: { children: DialogTriggerElement; onOpen(): void }) {
  return cloneElement(children, { onClick: onOpen, "aria-haspopup": "dialog" })
}
