/*
 * The one tick an iPhone gives a web page: its own, when a real switch is
 * turned by a real tap (iOS 17.4 and later; since 26.5 a scripted click is
 * silent). So an unseen label for such a switch lies over what is tapped. The
 * tap still reaches what is under it, once. Anywhere but on a touch WebKit
 * nothing is rendered.
 *
 * The switch stands apart from the label, so that its own click passes through
 * nothing; inside a dialog it stands in the dialog, as the page outside is inert.
 */
import { useEffect, useId, useRef } from 'react'

const feels = typeof window !== 'undefined' && matchMedia('(pointer: coarse)').matches && 'switch' in HTMLInputElement.prototype

// The tab bar chooses by itself as the finger lifts, and calls off the click
// that follows, which the switch needs. So that click is kept from the bar; where
// the bar has not chosen, the tab is pressed for it. Where it chose another, the
// finger having slid to it, that choice stands.
if (feels) {
  const selected = () => document.querySelector('[role=tab][aria-selected=true]')
  let before: Element | null = null
  addEventListener('pointerdown', () => { before = selected() }, true)
  addEventListener('click', (event) => {
    const label = event.target
    if (!(label instanceof HTMLLabelElement) || !label.classList.contains('haptic') || !event.isTrusted || event.detail === 0) return
    const tab = label.closest<HTMLElement>('[role=tab]')
    if (!tab) return
    event.stopImmediatePropagation()
    if (selected() === before && tab !== before) tab.click()
  }, true)
}

/** href: where the link under it leads. A label keeps a tap from following a link. */
export function HapticTap({ href }: { href?: string }) {
  return feels ? <Label href={href} /> : null
}

function Label({ href }: { href?: string }) {
  const id = useId()
  const label = useRef<HTMLLabelElement>(null)

  useEffect(() => {
    const input = document.createElement('input')
    input.type = 'checkbox'
    input.setAttribute('switch', '')
    input.id = id
    input.className = 'haptic-switch'
    input.tabIndex = -1
    input.setAttribute('aria-hidden', 'true')
    ;(label.current!.closest('dialog') ?? document.body).append(input)
    return () => input.remove()
  }, [id])

  return <label ref={label} className="haptic" htmlFor={id} aria-hidden="true" onClick={href ? () => { location.href = href } : undefined} />
}
