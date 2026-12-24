/** Lets React show the outcome of one event before the next one, as it does between two of a person. */
const nextTask = () => new Promise<void>((resolve) => setTimeout(resolve))

type ValueField = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
const isField = (target: EventTarget | null): target is ValueField =>
  target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement

/**
 * React answers no event from the moment a view transition starts to capture the page until it has updated it. What is
 * pressed then would be lost, and a form would be sent by the browser itself, which reloads the page and drops what
 * was typed. This keeps those events and gives them back as soon as the page is updated. Returns how to stop.
 */
export function keepInputDuringCaptures(document: Document): () => void {
  const view = document.defaultView
  if (!view || typeof document.startViewTransition !== "function") return () => undefined

  const start = document.startViewTransition.bind(document)
  let captures = 0
  let kept: (() => void)[] = []

  const giveBack = async () => {
    const events = kept
    kept = []
    for (const send of events) {
      send()
      await nextTask()
    }
  }

  const keepPress = (event: MouseEvent) => {
    const { target } = event
    if (captures === 0 || !(target instanceof view.Element)) return
    event.preventDefault()
    event.stopImmediatePropagation()
    // The copy still does what a press does: it follows a link, sends a form or marks a choice.
    kept.push(() => target.dispatchEvent(new view.MouseEvent("click", event)))
  }
  // The update puts back the value that React knew, so the one of the person goes with the news of it.
  const keepValue = ({ type, target }: Event) => {
    if (captures === 0 || !isField(target)) return
    const { value } = target
    kept.push(() => {
      // On the element itself React watches this property, and would take the value as its own.
      Object.getOwnPropertyDescriptor(Object.getPrototypeOf(target), "value")?.set?.call(target, value)
      target.dispatchEvent(new view.Event(type, { bubbles: true }))
    })
  }

  document.startViewTransition = (update) => {
    const transition = start(update)
    captures += 1
    const updated = () => {
      captures -= 1
      if (captures === 0) void giveBack()
    }
    transition.updateCallbackDone.then(updated, updated)
    return transition
  }
  view.addEventListener("click", keepPress, true)
  view.addEventListener("input", keepValue, true)
  view.addEventListener("change", keepValue, true)

  return () => {
    document.startViewTransition = start
    view.removeEventListener("click", keepPress, true)
    view.removeEventListener("input", keepValue, true)
    view.removeEventListener("change", keepValue, true)
  }
}
