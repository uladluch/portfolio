/*
 * The app in the phone: a toolbar with a large title, and a tab bar.
 *
 * The glass comes from https://liquidglass.onemorethink.dev (MIT); the files in
 * liquid-glass/ are untouched copies, so they can be replaced by newer ones.
 * Sizes and places are set in ../scene.css, in iOS points.
 *
 * Projects is the belt. The other two sections, and the two toolbar buttons,
 * are placeholders: they answer a press, and do nothing yet.
 */
import { useState } from 'react'
import { createRoot } from 'react-dom/client'

import { personIcon, projectsIcon, starIcon } from './icons'
import { GlassButton } from './liquid-glass/glass-button'
import { GlassTabBar } from './liquid-glass/glass-tab-bar'

const SECTIONS = [
  { value: 'projects', label: 'Projects', icon: projectsIcon },
  { value: 'item-2', label: 'Item', icon: starIcon },
  { value: 'item-3', label: 'Item', icon: personIcon },
]

function App() {
  const [section, setSection] = useState('projects')
  return (
    <>
      <div className="toolbar">
        <div className="toolbar__bar">
          <GlassButton aria-label="Leading item">{starIcon}</GlassButton>
          <GlassButton aria-label="Trailing item">{starIcon}</GlassButton>
        </div>
        <h1 className="toolbar__title">{SECTIONS.find(({ value }) => value === section)?.label}</h1>
      </div>
      <div className="tabs">
        <GlassTabBar aria-label="Sections" items={SECTIONS} value={section} onValueChange={setSection} />
      </div>
    </>
  )
}

const root = document.querySelector('.app')
if (root) createRoot(root).render(<App />)
