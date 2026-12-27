/*
 * The phone and the belt of works behind it. React builds the elements;
 * belt.ts moves and draws the works, outside of React, frame by frame.
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react'

import { AppBars } from './app-bars'
import { EmptyState } from './empty-state'
import { HapticTap } from './haptic-tap'
import { haptic } from './haptics'
import { tap } from './sound'
import bezelImage from './assets/bezel.webp'
import { startBelt } from './belt'
import { SystemBars } from './system-bars'
import type { Work } from './works'

type Props = {
  works: Work[]
  onOpen: (work: Work) => void
  // The belt has let go for another work; back is true when it is the one before.
  onFocus: (work: Work, back: boolean, force: number) => void
  // It gives but holds: push is -1 to 1, next the work that way.
  onPush: (next: Work, push: number) => void
}

export function Scene({ works, onOpen, onFocus, onPush }: Props) {
  const scene = useRef<HTMLElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const grip = useRef<HTMLButtonElement>(null)
  const bezel = useRef<HTMLImageElement>(null)
  const open = useRef(onOpen)
  const focus = useRef(onFocus)
  const focused = useRef(0)
  const pushed = useRef(onPush)
  const belt = useRef<ReturnType<typeof startBelt>>(null)
  const [section, setSection] = useState('portfolio')
  const away = section !== 'portfolio'
  const [index, setIndex] = useState<number | null>(null) // null until the belt first moves

  useEffect(() => {
    open.current = onOpen
    focus.current = onFocus
    pushed.current = onPush
  })

  useEffect(() => {
    const started = startBelt({
      scene: scene.current!,
      canvas: canvas.current!,
      grip: grip.current!,
      bezel: bezel.current!,
      works,
      onPush: (push, next) => pushed.current(works[next], push),
      onSettle: (at, force) => {
        setIndex(at)
        const ahead = (at - focused.current + works.length) % works.length
        focused.current = at
        focus.current(works[at], ahead > works.length / 2, force)
      },
      onArrive: () => haptic('align'),
      onOpen: (at) => open.current(works[at]),
    })
    belt.current = started
    return started.stop
  }, [works])

  // Before paint, so the phone's content changes in one frame.
  useLayoutEffect(() => belt.current?.show(!away), [away])

  return (
    <main ref={scene} className="scene" tabIndex={0} role="region" aria-roledescription={away ? undefined : 'carousel'} aria-label={away ? section[0].toUpperCase() + section.slice(1) : 'Work'}>
      <div className="phone__screen" />
      <canvas ref={canvas} className="belt" aria-hidden="true" />
      <div className="app">
        <AppBars section={section} onSectionChange={(next) => { haptic('tick'); tap('open'); setSection(next) }} />
        {away && <EmptyState section={section} />}
      </div>
      <SystemBars />
      <img ref={bezel} className="phone__bezel" src={bezelImage} width="990" height="2048" alt="" draggable="false" />
      <button ref={grip} className="grip" type="button" data-away={away || undefined} aria-label={`${works[index ?? 0].title}, open the case study`}>
        <HapticTap />
      </button>
      <p className="visually-hidden" aria-live="polite">
        {!away && index !== null && `Work ${index + 1} of ${works.length}, ${works[index].title}`}
      </p>
    </main>
  )
}
