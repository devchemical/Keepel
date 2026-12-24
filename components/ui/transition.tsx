"use client"

import {
  addTransitionType,
  startTransition,
  useDeferredValue,
  useEffect,
  useMemo,
  useState,
  ViewTransition,
  type CSSProperties,
  type ReactNode,
} from "react"
import { usePathname } from "next/navigation"
import { snapshotView, type SnapshotState } from "@/lib/data/snapshot-machine"

/*
 * React runs the browser's view transitions around these when what they hold changes in a transition: a navigation,
 * `changeInPlace` or a deferred value. Any other update shows at once. `styles/view-transitions.css` draws them.
 */

/** For the `transitionTypes` of a link, by where it leads in the application. A link without one only fades. */
export const FORWARD = ["forward"]
export const BACK = ["back"]

const byDirection = (base: string) => ({ forward: `${base} forward`, back: `${base} back`, default: base })
const ARRIVE = byDirection("arrive")
const LEAVE = byDirection("leave")

const CHANGE = "change"
/**
 * Only for a change asked for as such. React takes any part that renders again as changed, and checking the session
 * renders the whole view: without this, the page would be captured, deaf for a moment, to show the same as before.
 */
const ON_CHANGE = { [CHANGE]: "auto", default: "none" }

/** An update that moves what is on screen. Under an open dialog or menu nothing is seen to move, so it is immediate. */
export function changeInPlace(update: () => void) {
  if (document.querySelector("dialog[open], :popover-open")) return update()
  startTransition(() => {
    addTransitionType(CHANGE)
    update()
  })
}

/** A whole view. Its loading state has the same address, so one turns into the other without leaving first. */
export function PageTransition({ children }: { children: ReactNode }) {
  // React puts the name in a selector as it is: a slash there throws in the middle of an update, which is then lost.
  const name = `page${usePathname().replace(/[^\w-]/g, "-")}`
  return (
    <ViewTransition name={name} enter={ARRIVE} exit={LEAVE} share="auto" default="none">
      {children}
    </ViewTransition>
  )
}

/** The same thing in two views: it travels from its place in one to its place in the other. */
export function SharedTransition({ name, children }: { name: string; children: ReactNode }) {
  return (
    <ViewTransition name={name} share="auto" default="none">
      {children}
    </ViewTransition>
  )
}

/** A part of a view that changes in place, or moves because one above it grew. */
export function ReflowTransition({ children }: { children: ReactNode }) {
  return (
    <ViewTransition update={ON_CHANGE} default="none">
      {children}
    </ViewTransition>
  )
}

/** One row of a list. It needs a `key`. */
export function RowTransition({ children }: { children: ReactNode }) {
  return (
    <ViewTransition enter="row" exit="row" update={ON_CHANGE} default="none">
      {children}
    </ViewTransition>
  )
}

/** The skeleton of a view, or the content that takes its place. */
export function RevealTransition({ children }: { children: ReactNode }) {
  return (
    <ViewTransition enter="arrive" exit="leave" default="none">
      {children}
    </ViewTransition>
  )
}

/** What a view shows of a snapshot. Content waits for a transition to appear; it never outlives the snapshot. */
export function useSnapshotView(snapshot: SnapshotState) {
  const view = snapshotView(snapshot)
  const settled = useDeferredValue(view)
  return view === "content" ? settled : view
}

/**
 * Data of the account, a step behind: what it changes moves instead of being replaced. Every load brings new objects,
 * so it is compared by what it says and one that changes nothing moves nothing.
 */
export function useSettledData<Data>(data: Data) {
  const latest = JSON.stringify(data)
  const [settled, setSettled] = useState(latest)
  useEffect(() => {
    if (latest !== settled) changeInPlace(() => setSettled(latest))
  }, [latest, settled])
  return useMemo(() => JSON.parse(settled) as Data, [settled])
}

/** For what stays over the page, such as a bar: view transitions paint it on top and keep it still. */
export function fixedInTransitions(name: string) {
  return { viewTransitionName: name, viewTransitionClass: "fixed" } as CSSProperties
}
