import { StrictMode, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'

import './tokens.css'
import './glass.css'
import './scene.css'

import { CaseStudy } from './case-study'
import { haptic } from './haptics'
import { tap } from './sound'
import { Colophon, Headline, Mark } from './page-chrome'
import type { WordLens } from './word-lens'
import { Scene } from './scene'
import { type Work, WORKS } from './works'

function App() {
  const [work, setWork] = useState<Work | null>(null)
  const word = useRef<WordLens>(null) // the title's, moved without a render
  return (
    <>
      <Headline first={WORKS[0].role} word={word} />
      <Mark />
      <Scene
        works={WORKS}
        onOpen={(next) => { haptic('tick'); tap('open'); setWork(next) }}
        onFocus={({ role }, back, force) => word.current?.turn(role, back, force)}
        onPush={({ role }, push) => word.current?.lean(role, push)}
      />
      <Colophon />
      <CaseStudy work={work} onClose={() => { haptic('tick'); tap('close'); setWork(null) }} />
    </>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
