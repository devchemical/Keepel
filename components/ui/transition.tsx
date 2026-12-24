"use client"

import { useDeferredValue, useMemo, ViewTransition, type CSSProperties, type ReactNode } from "react"
import { usePathname } from "next/navigation"
import { snapshotView, type SnapshotState } from "@/lib/data/snapshot-machine"

/*
 * React runs the browser's view transitions around these when what they hold changes in a transition: a navigation,
 * `startTransition` or a deferred value. Any other update shows at once. `styles/view-transitions.css` draws them.
 */

/** For the `transitionTypes` of a link, by where it leads in the application. A link without one only fades. */
export const FORWARD = ["forward"]
export const BACK = ["back"]

const byDirection = (base: string) => ({ forward: `${base} forward`, back: `${base} back`, default: base })
const ARRIVE = byDirection("arrive")
const LEAVE = byDirection("leave")

/** A whole view. Its loading state has the same address, so one turns into the other without leaving first. */
export function PageTransition({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  return (
    <ViewTransition name={`page-${pathname}`} enter={ARRIVE} exit={LEAVE} share="auto" default="none">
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
    <ViewTransition update="auto" default="none">
      {children}
    </ViewTransition>
  )
}

/** One row of a list. It needs a `key`. */
export function RowTransition({ children }: { children: ReactNode }) {
  return (
    <ViewTransition enter="row" exit="row" update="auto" default="none">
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
 * Data of the account, behind in a transition: what it changes moves instead of being replaced. Every load brings new
 * objects, so it is compared by what it says and one that changes nothing moves nothing.
 */
export function useDeferredData<Data>(data: Data) {
  const settled = useDeferredValue(JSON.stringify(data))
  return useMemo(() => JSON.parse(settled) as Data, [settled])
}

/** For what stays over the page, such as a bar: view transitions paint it on top and keep it still. */
export function fixedInTransitions(name: string) {
  return { viewTransitionName: name, viewTransitionClass: "fixed" } as CSSProperties
}
