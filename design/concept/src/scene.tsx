/*
 * The phone and the belt of works behind it. React builds the elements;
 * belt.ts moves and draws the works, outside of React, frame by frame.
 */
import { useEffect, useRef, useState } from 'react'

import { AppBars } from './app-bars'
import bezelImage from './assets/bezel.webp'
import { startBelt } from './belt'
import { SystemBars } from './system-bars'
import type { Work } from './works'

export function Scene({ works, onOpen }: { works: Work[]; onOpen: (work: Work) => void }) {
  const scene = useRef<HTMLElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const grip = useRef<HTMLButtonElement>(null)
  const bezel = useRef<HTMLImageElement>(null)
  const open = useRef(onOpen)
  const [index, setIndex] = useState<number | null>(null) // null until the belt first moves

  useEffect(() => {
    open.current = onOpen
  })

  useEffect(
    () =>
      startBelt({
        scene: scene.current!,
        canvas: canvas.current!,
        grip: grip.current!,
        bezel: bezel.current!,
        works,
        onSettle: setIndex,
        onOpen: (at) => open.current(works[at]),
      }),
    [works],
  )

  return (
    <main ref={scene} className="scene" tabIndex={0} role="region" aria-roledescription="carousel" aria-label="Work">
      <div className="phone__screen" />
      <canvas ref={canvas} className="belt" aria-hidden="true" />
      <div className="app">
        <AppBars />
      </div>
      <SystemBars />
      <img ref={bezel} className="phone__bezel" src={bezelImage} width="990" height="2048" alt="" draggable="false" />
      <button ref={grip} className="grip" type="button" aria-label={`${works[index ?? 0].title}, open the case study`} />
      <p className="visually-hidden" aria-live="polite">
        {index !== null && `Work ${index + 1} of ${works.length}, ${works[index].title}`}
      </p>
    </main>
  )
}
