/*
 * The app in the phone: a toolbar with a large title, and a tab bar.
 *
 * The glass comes from https://liquidglass.onemorethink.dev (MIT); the files in
 * liquid-glass/ are untouched copies, so they can be replaced by newer ones.
 * Sizes and places are set in ../scene.css, in iOS points.
 *
 * Portfolio is the belt. The other sections only change the title so far, and
 * the two toolbar buttons are placeholders, hidden in ../scene.css.
 */
import { useState } from 'react'
import { createRoot } from 'react-dom/client'

import { CaseStudy } from './case'
import { aboutIcon, blogIcon, conceptsIcon, contactIcon, portfolioIcon, starIcon } from './icons'
import { GlassButton } from './liquid-glass/glass-button'
import { GlassTabBar } from './liquid-glass/glass-tab-bar'

const SECTIONS = [
  { value: 'blog', label: 'Blog', icon: blogIcon },
  { value: 'concepts', label: 'Concepts', icon: conceptsIcon },
  { value: 'portfolio', label: 'Portfolio', icon: portfolioIcon },
  { value: 'about', label: 'About', icon: aboutIcon },
  { value: 'contact', label: 'Contact', icon: contactIcon },
]

function App() {
  const [section, setSection] = useState('portfolio')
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

const over = document.querySelector('.over')
if (over) createRoot(over).render(<CaseStudy />)
