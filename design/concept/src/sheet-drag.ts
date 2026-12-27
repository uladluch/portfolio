/*
 * Pulling a window down to close it, as an iOS sheet: by its toolbar, or by its
 * content once that is scrolled to the top.
 *
 * The card moves by its `translate`; `--pulled`, from 0 to 1, lets the page behind
 * light up along with it. Both are in glass-window.css.
 */

import { haptic } from './haptics'

const FAR = 0.3     // share of the card's height that is far enough to close it
const FAST = 0.5    // px per ms; a flick this quick closes it from anywhere
const STIFF = 0.12  // how much of a pull upwards it follows
const BACK = 400    // ms
const FLICK = 24    // px; less than this is a slip of the hand, however quick

type Parts = { dialog: HTMLElement; card: HTMLElement; bar: HTMLElement; scroll: HTMLElement }

/** Starts listening, and returns what stops it. */
export function startSheetDrag({ dialog, card, bar, scroll }: Parts, onClose: () => void) {
  const life = new AbortController()
  const { signal } = life

  let from: number | null = null // where the pull began; null while there is none
  let offset = 0
  let speed = 0
  let last = { y: 0, time: 0 }

  const leaving = () => 'leaving' in dialog.dataset

  const begin = (y: number, time: number) => {
    if (leaving()) return
    from = y
    offset = speed = 0
    last = { y, time }
    dialog.dataset.dragging = ''
  }

  const move = (y: number, time: number) => {
    if (from === null) return
    const pull = y - from
    const far = card.offsetHeight * FAR
    const was = offset
    offset = pull > 0 ? pull : pull * STIFF
    if (was <= far && offset > far) haptic('edge') // let go here, and it closes
    if (time > last.time) speed = 0.6 * ((y - last.y) / (time - last.time)) + 0.4 * speed
    last = { y, time }
    card.style.translate = `0 ${offset}px`
    dialog.style.setProperty('--pulled', String(Math.min(1, Math.max(0, offset / card.offsetHeight))))
  }

  const end = (time: number, cancelled = false) => {
    if (from === null) return
    from = null
    delete dialog.dataset.dragging
    if (leaving()) return // closed by the cross or Esc while being pulled
    if (time - last.time > 80) speed = 0 // it was held still before it was let go
    const closes = !cancelled && offset > 0 && ((speed > FAST && offset > FLICK) || (offset > card.offsetHeight * FAR && speed > -FAST))
    if (closes) {
      onClose() // the window leaves from where it is
      return
    }
    card.style.translate = ''
    dialog.style.removeProperty('--pulled')
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
    if (offset && !calm) card.animate({ translate: [`0 ${offset}px`, '0 0'] }, { duration: BACK, easing: 'cubic-bezier(0.32, 0.72, 0, 1)' })
  }

  bar.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || event.button !== 0 || event.ctrlKey || (event.target as Element).closest('button, a')) return
    bar.setPointerCapture(event.pointerId)
    begin(event.clientY, event.timeStamp)
  }, { signal })
  bar.addEventListener('pointermove', (event) => {
    if (!event.isPrimary) return
    if (!event.buttons) end(event.timeStamp, true) // the release never reached the page
    else move(event.clientY, event.timeStamp)
  }, { signal })
  bar.addEventListener('lostpointercapture', (event) => {
    if (event.isPrimary) end(event.timeStamp, true)
  }, { signal })
  bar.addEventListener('pointerup', (event) => {
    if (event.isPrimary) end(event.timeStamp)
  }, { signal })
  bar.addEventListener('pointercancel', (event) => {
    if (event.isPrimary) end(event.timeStamp, true)
  }, { signal })

  // In the content the browser scrolls by itself, and only touch events can still
  // take a gesture from it: one that starts at the top and goes down.
  let touch: { x: number; y: number } | null = null
  scroll.addEventListener('touchstart', (event) => {
    if (event.touches.length > 1) { // a pinch
      touch = null
      end(event.timeStamp, true)
      return
    }
    const { clientX: x, clientY: y } = event.touches[0]
    touch = scroll.scrollTop <= 0 ? { x, y } : null
  }, { signal, passive: true })
  scroll.addEventListener('touchmove', (event) => {
    if (!touch) return
    const { clientX: x, clientY: y } = event.touches[0]
    if (from === null) {
      const down = y - touch.y
      if (down === 0 && x === touch.x) return
      if (down <= Math.abs(x - touch.x) || !event.cancelable) { touch = null; return }
      begin(y, event.timeStamp)
    }
    event.preventDefault()
    move(y, event.timeStamp)
  }, { signal, passive: false })
  const lift = (event: TouchEvent) => {
    if (touch) end(event.timeStamp, event.type === 'touchcancel')
    touch = null
  }
  scroll.addEventListener('touchend', lift, { signal })
  scroll.addEventListener('touchcancel', lift, { signal })

  return () => life.abort()
}
