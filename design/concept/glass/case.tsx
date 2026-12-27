/*
 * The case study window: a glass card over the whole page, opened by a tap on
 * the work in the phone. ../scene.js says which work, with a `case:open` event.
 *
 * Its toolbar is Toolbar - Top, Title Display Mode = Inline, of the iOS 27
 * Builder kit in Figma. The window is outside the phone, so its points are px.
 */
import { useEffect, useRef, useState } from 'react'

import { closeIcon } from './icons'
import { GlassButton } from './liquid-glass/glass-button'
import { GlassCard } from './liquid-glass/glass-card'

type Work = { title: string; cover: string; color: string }

// Clear enough to see the works behind, which bend and split into colours at the rim.
const CASE_GLASS = {
  bendMode: 'bezel',
  bendDepth: 0.24,
  refraction: 2,
  dispersion: 0.8,
  rimShine: 1,
  saturation: 1.5,
} as const
const LEAVE = 220 // ms, as in ../scene.css

export function CaseStudy() {
  const [work, setWork] = useState<Work | null>(null)
  const [leaving, setLeaving] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const open = (event: Event) => {
      setLeaving(false)
      setWork((event as CustomEvent<Work>).detail)
    }
    window.addEventListener('case:open', open)
    return () => window.removeEventListener('case:open', open)
  }, [])

  useEffect(() => {
    if (work) dialog.current?.showModal()
  }, [work])

  useEffect(() => {
    if (!leaving) return
    const timer = setTimeout(() => {
      dialog.current?.close() // gives the focus back to the work
      setWork(null)
      setLeaving(false)
    }, LEAVE)
    return () => clearTimeout(timer)
  }, [leaving])

  if (!work) return null
  const close = () => setLeaving(true)

  return (
    <dialog
      ref={dialog}
      className="case"
      data-leaving={leaving || undefined}
      aria-labelledby="case-title"
      onCancel={(event) => {
        event.preventDefault()
        close()
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) close() // beside the card
      }}
    >
      <GlassCard surface="liquid" tint={0.5} blur={4} optics={CASE_GLASS} className="case__card rounded-case">
        <div className="case__scroll" tabIndex={-1}>
          <img className="case__cover" src={work.cover} alt="" style={{ background: work.color }} />
          {/* Where the text and pictures of the case will go. */}
          <div className="case__draft" aria-hidden="true">
            <i /><i /><i /><i /><b /><i /><i /><i /><b />
          </div>
        </div>
        <header className="case__bar">
          <h2 id="case-title">{work.title}</h2>
          <GlassButton aria-label="Close" onClick={close}>{closeIcon}</GlassButton>
        </header>
      </GlassCard>
    </dialog>
  )
}
