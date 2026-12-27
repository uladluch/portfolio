import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'

import './tokens.css'
import './glass.css'
import './scene.css'

import { CaseStudy } from './case-study'
import { Colophon, Headline } from './page-chrome'
import { Scene } from './scene'
import { type Work, WORKS } from './works'

function App() {
  const [work, setWork] = useState<Work | null>(null)
  return (
    <>
      <Headline />
      <Scene works={WORKS} onOpen={setWork} />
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
