/*
 * GlassWindow: a glass window over the whole page, for any content.
 *
 *   const [open, setOpen] = useState(false)
 *   <GlassWindow open={open} title="Serene" onClose={() => setOpen(false)}>
 *     …anything; it scrolls under the toolbar
 *   </GlassWindow>
 *
 * The cross, Esc and a press beside the window call `onClose`. The window leaves
 * once `open` is false, so keep the content until then: `onClosed` says when it
 * is gone. The focus goes back to where it was.
 *
 * Its toolbar is Toolbar - Top, Title Display Mode = Inline, of the iOS 27
 * Builder kit in Figma. The look is in glass-window.css.
 */
import { type ReactNode, useEffect, useId, useRef, useState } from 'react'

import { closeIcon } from './icons'
import { GlassButton } from './liquid-glass/glass-button'
import { GlassCard } from './liquid-glass/glass-card'

const LEAVE = 220 // ms, as in glass-window.css

type GlassWindowProps = {
  open: boolean
  title: string
  onClose: () => void
  onClosed?: () => void
  closeLabel?: string
  children: ReactNode
}

export function GlassWindow({ open, title, onClose, onClosed, closeLabel = 'Close', children }: GlassWindowProps) {
  const [shown, setShown] = useState(open)
  const dialog = useRef<HTMLDialogElement>(null)
  const closed = useRef(onClosed)
  const titleId = useId()

  useEffect(() => {
    closed.current = onClosed
  })

  if (open && !shown) setShown(true)

  useEffect(() => {
    if (!shown) return
    if (open) {
      if (!dialog.current?.open) dialog.current?.showModal()
      return
    }
    const timer = setTimeout(() => {
      dialog.current?.close() // gives the focus back
      setShown(false)
      closed.current?.()
    }, LEAVE)
    return () => clearTimeout(timer)
  }, [open, shown])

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
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose() // beside the card
      }}
    >
      <GlassCard tintAmount="tinted" tintColor="#ffffffc7" className="glass-window__card rounded-window">
        <div className="glass-window__scroll" tabIndex={-1}>{children}</div>
        <header className="glass-window__bar">
          <h2 id={titleId}>{title}</h2>
          <GlassButton aria-label={closeLabel} onClick={onClose}>{closeIcon}</GlassButton>
        </header>
      </GlassCard>
    </dialog>
  )
}
