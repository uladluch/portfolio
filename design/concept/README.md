# design.luch.dev, the new design

Vite, React and TypeScript. Not deployed yet: the live site is `../public`.

```sh
npm install
npm run dev      # http://localhost:4556, updates as files change
npm run build    # type check, then the site in dist/
```

- `src/main.tsx` puts the page together; `src/works.ts` is the list of works.
- `src/belt.ts` moves and draws the works (WebGL 2), outside of React. It also
  plays the ring that takes them away when another section is up (`Scene.wave`
  and `Scene.gone(0.5)` in the console tune and hold it). The phone's screen
  takes a light tint from the work in it (`Scene.look.tint`, 0 is white).
- Above the phone stands "iOS Product Designer"; "Product" turns to "Growth"
  for the works with `role: 'Growth'` (`src/works.ts`), as the belt lets go for them,
  green for the one and red for the other. A drop of the library's clear glass
  carries the change across the word (`src/word-lens.ts`, `Scene.word` in the
  console tunes it); while the belt only gives under the hand, it peeks out.
  Without WebGL 2, or with reduced motion, the word just changes. The logo sits halfway
  between the phone and the company line.
- At 600 px wide and less the site is the app alone: no bezel, logo, company line
  or works around it (end of `src/scene.css`).
- Sound (`src/sound.ts`), only with a mouse or a trackpad, made with Web Audio:
  ticks as the belt travels, like a watch's crown, a click as a work seats, a
  button's down and up for taps. It needs one click or key first.
  `Scene.sound(false)` turns it off and is remembered; on localhost keys 1, 2,
  3 try other voices.
- Haptics (`src/haptics.ts`, named moments): a browser's own haptics if it ever
  has them (WICG `navigator.playHaptics`, the only way to a Mac trackpad), else
  Android's vibration. An iPhone ticks only for a real tap on a real switch, so
  `src/haptic-tap.tsx` lays a label over the tabs, the work, the cross and the
  contact button; a swipe or a pull is not felt there. iPads have no motor.
- `src/glass-window.tsx` is the glass window for any content; `src/case-study.tsx` uses it.
- `src/liquid-glass/` are untouched copies from https://liquidglass.onemorethink.dev (MIT).
- `src/tokens.css` is generated from the luch.dev `main.css`: run `npm run tokens` in the repository root.

## Publishing

`npm run build` here, then `npx wrangler deploy` from `design/` puts `dist/` on
design.luch.dev. `public/` holds what keeps its address (favicon, `og.png`,
`robots.txt`, `_headers`). `design/public/` is the earlier page, no longer
served; `npx wrangler rollback` returns to a previous deployment.
