/*
 * The tab bar in the phone.
 *
 * It comes from https://liquidglass.onemorethink.dev (MIT); the files in
 * liquid-glass/ are untouched copies, so they can be replaced by newer ones.
 * Its size and place are set in ../scene.css, in iOS points.
 *
 * Projects is the belt. The other two sections are placeholders: they can be
 * chosen, and show nothing of their own yet.
 */
import { createRoot } from 'react-dom/client'

import { personIcon, projectsIcon, starIcon } from './icons'
import { GlassTabBar } from './liquid-glass/glass-tab-bar'

const SECTIONS = [
  { value: 'projects', label: 'Projects', icon: projectsIcon },
  { value: 'item-2', label: 'Item', icon: starIcon },
  { value: 'item-3', label: 'Item', icon: personIcon },
]

const root = document.querySelector('.tabs')
if (root) createRoot(root).render(<GlassTabBar aria-label="Sections" items={SECTIONS} />)
