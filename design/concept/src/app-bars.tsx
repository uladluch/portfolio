/*
 * The app in the phone: a toolbar with a large title, and a tab bar.
 *
 * The glass comes from https://liquidglass.onemorethink.dev (MIT); the files in
 * liquid-glass/ are untouched copies, so they can be replaced by newer ones.
 * Sizes and places are set in scene.css, in iOS points.
 *
 * Portfolio is the belt. The other sections are empty so far (empty-state.tsx),
 * and the two toolbar buttons are placeholders, hidden in scene.css.
 */
import { aboutIcon, blogIcon, conceptsIcon, contactIcon, portfolioIcon, starIcon } from './icons'
import { HapticTap } from './haptic-tap'
import { GlassButton } from './liquid-glass/glass-button'
import { GlassTabBar } from './liquid-glass/glass-tab-bar'

// An icon carries the iPhone's tick: it lies over the whole tab, the button.
const SECTIONS = [
  { value: 'blog', label: 'Blog', icon: blogIcon },
  { value: 'concepts', label: 'Concepts', icon: conceptsIcon },
  { value: 'portfolio', label: 'Portfolio', icon: portfolioIcon },
  { value: 'about', label: 'About', icon: aboutIcon },
  { value: 'contact', label: 'Contact', icon: contactIcon },
].map(({ icon, ...section }) => ({ ...section, icon: <>{icon}<HapticTap /></> }))

export function AppBars({ section, onSectionChange }: { section: string; onSectionChange: (section: string) => void }) {
  return (
    <>
      <div className="toolbar">
        <div className="toolbar__bar">
          <GlassButton aria-label="Leading item">{starIcon}</GlassButton>
          <GlassButton aria-label="Trailing item">{starIcon}</GlassButton>
        </div>
        <h2 className="toolbar__title">{SECTIONS.find(({ value }) => value === section)?.label}</h2>
      </div>
      <div className="tabs">
        <GlassTabBar aria-label="Sections" items={SECTIONS} value={section} onValueChange={onSectionChange} />
      </div>
    </>
  )
}
