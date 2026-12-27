/*
 * GlassWindow: a glass window over the whole page, for any content.
 *
 *   const [open, setOpen] = useState(false)
 *   <GlassWindow open={open} title="Serene" onClose={() => setOpen(false)}>
 *     …anything; it scrolls under the toolbar
 *   </GlassWindow>
 *
 * The cross, Esc and a press beside the window call `onClose`. The window leaves
 * once `open` is false, so keep the content for that moment. The focus goes back
 * to where it was.
 *
 * Its toolbar is Toolbar - Top, Title Display Mode = Inline, of the iOS 27
 * Builder kit in Figma. The look is in glass-window.css.
 */
import { type ReactNode, useEffect, useId, useRef, useState } from 'react'

import { HapticTap } from './haptic-tap'
import { closeIcon } from './icons'
import { GlassButton } from './liquid-glass/glass-button'
import { GlassCard } from './liquid-glass/glass-card'
import './glass-window.css'
import { startSheetDrag } from './sheet-drag'

const LEAVE = 320 // ms, as in glass-window.css

type GlassWindowProps = {
  open: boolean
  title: string
  action?: ReactNode // on the right of the toolbar
  onClose: () => void
  closeLabel?: string
  children: ReactNode
}

export function GlassWindow({ open, title, action, onClose, closeLabel = 'Close', children }: GlassWindowProps) {
  const [shown, setShown] = useState(open)
  const dialog = useRef<HTMLDialogElement>(null)
  const pressedBeside = useRef(false)
  const close = useRef(onClose)
  const titleId = useId()

  if (open && !shown) setShown(true)

  useEffect(() => {
    close.current = onClose
  })

  useEffect(() => {
    if (!shown) return
    if (open) {
      if (!dialog.current?.open) dialog.current?.showModal()
      // Opened again before it had left: drop what a pull had moved.
      dialog.current?.style.removeProperty('--pulled')
      dialog.current?.querySelector<HTMLElement>('.glass-window__card')?.style.removeProperty('translate')
      return
    }
    const timer = setTimeout(() => {
      dialog.current?.close() // gives the focus back
      setShown(false)
    }, LEAVE)
    return () => clearTimeout(timer)
  }, [open, shown])

  useEffect(() => {
    if (!shown) return
    const part = (name: string) => dialog.current!.querySelector<HTMLElement>(`.glass-window__${name}`)!
    const card = part('card')
    const stop = startSheetDrag({ dialog: dialog.current!, card, bar: part('bar'), scroll: part('scroll') }, () => close.current())
    // The glass took its picture of the page on the way in: take it again in
    // place, the card's and each button's, which listen on their own.
    const settle = (event: AnimationEvent) => {
      if (event.target !== card) return
      for (const host of [card, ...card.querySelectorAll('[data-glass-host]')]) host.dispatchEvent(new Event('glass-measure'))
    }
    card.addEventListener('animationend', settle)
    return () => {
      stop()
      card.removeEventListener('animationend', settle)
    }
  }, [shown])

  if (!shown) return null

  return (
    <dialog
      ref={dialog}
      className="glass-window"
      data-leaving={!open || undefined}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      // Only a press that also began beside the card closes the window: one that
      // began inside and ended here was selecting text.
      onPointerDown={(event) => {
        pressedBeside.current = event.target === event.currentTarget
      }}
      onClick={(event) => {
        if (pressedBeside.current && event.target === event.currentTarget) onClose()
      }}
    >
      <GlassCard tintAmount="tinted" tintColor="#ffffffc7" className="glass-window__card rounded-window">
        <div className="glass-window__scroll" tabIndex={-1}>{children}</div>
        <header className="glass-window__bar">
          <span className="glass-window__grabber" aria-hidden="true" />
          <GlassButton className="glass-window__close" aria-label={closeLabel} onClick={onClose}>{closeIcon}<HapticTap /></GlassButton>
          <h2 id={titleId}>{title}</h2>
          <div className="glass-window__action">{action}</div>
        </header>
      </GlassCard>
    </dialog>
  )
}
