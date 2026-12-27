import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'

import './tokens.css'
import './glass.css'
import './scene.css'

import { CaseStudy } from './case-study'
import { Colophon, Headline, Mark } from './page-chrome'
import { Scene } from './scene'
import { type Work, WORKS } from './works'

function App() {
  const [work, setWork] = useState<Work | null>(null)
  const [title, setTitle] = useState({ role: WORKS[0].role, back: false })
  return (
    <>
      <Headline {...title} />
      <Mark />
      <Scene works={WORKS} onOpen={setWork} onFocus={({ role }, back) => setTitle((last) => (last.role === role ? last : { role, back }))} />
      <Colophon />
      <CaseStudy work={work} onClose={() => setWork(null)} />
    </>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
