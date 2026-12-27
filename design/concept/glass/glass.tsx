/*
 * Liquid glass on the scene's controls.
 *
 * The glass comes from https://liquidglass.onemorethink.dev (MIT); its files in
 * liquid-glass/ are untouched copies, so they can be replaced by newer ones.
 *
 * Every link or button marked data-glass is redrawn in place as glass. The page
 * is complete without this file: the control keeps its plain CSS look until the
 * glass has drawn, and for good where there is no WebGL 2.
 *
 * Not loaded at the moment: no control on the page uses it. To bring it back,
 * add <script src="glass.js" defer></script> to index.html, and create the
 * belt's WebGL context with preserveDrawingBuffer: true so it can be read.
 */
import { createRoot } from 'react-dom/client'

import { GlassLayer } from './liquid-glass/glass-layer'

for (const host of document.querySelectorAll<HTMLElement>('[data-glass]')) {
  const label = host.textContent?.trim()
  host.setAttribute('data-glass-host', '')
  // The layer has to be the control's own first child, so React takes over the
  // inside of the control. live: the belt moves behind the glass, so what it
  // bends is read again on every frame.
  createRoot(host).render(
    <>
      <GlassLayer live />
      <span>{label}</span>
    </>,
  )
}
