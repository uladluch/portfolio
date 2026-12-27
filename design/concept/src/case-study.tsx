/* The case study of a work, in a window over the page. No work, no window. */
import { useState } from 'react'

import { ContactButton } from './contact-button'
import { GlassWindow } from './glass-window'
import type { Work } from './works'

export function CaseStudy({ work, onClose }: { work: Work | null; onClose: () => void }) {
  // The last work stays in the window while it leaves.
  const [shown, setShown] = useState(work)
  if (work && work !== shown) setShown(work)
  if (!shown) return null

  return (
    <GlassWindow open={work !== null} title={shown.title} action={<ContactButton />} onClose={onClose}>
      <img className="case__cover" src={shown.cover} alt="" style={{ background: shown.color }} />
      {/* Where the text and pictures of the case will go. */}
      <div className="case__draft" aria-hidden="true">
        <i /><i /><i /><i /><b /><i /><i /><i /><b />
      </div>
    </GlassWindow>
  )
}
