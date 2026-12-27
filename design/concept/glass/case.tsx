/*
 * The case study: opened by a tap on the work in the phone. ../scene.js says
 * which work, with a `case:open` event.
 */
import { useEffect, useState } from 'react'

import { GlassWindow } from './glass-window'

type Work = { title: string; cover: string; color: string }

export function CaseStudy() {
  const [work, setWork] = useState<Work | null>(null)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const show = (event: Event) => {
      setWork((event as CustomEvent<Work>).detail)
      setOpen(true)
    }
    window.addEventListener('case:open', show)
    return () => window.removeEventListener('case:open', show)
  }, [])

  if (!work) return null

  return (
    <GlassWindow open={open} title={work.title} onClose={() => setOpen(false)} onClosed={() => setWork(null)}>
      <img className="case__cover" src={work.cover} alt="" style={{ background: work.color }} />
      {/* Where the text and pictures of the case will go. */}
      <div className="case__draft" aria-hidden="true">
        <i /><i /><i /><i /><b /><i /><i /><i /><b />
      </div>
    </GlassWindow>
  )
}
