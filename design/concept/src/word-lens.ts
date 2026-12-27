/*
 * The change of the title's middle word, "Product" or "Growth": a drop of the
 * library's clear glass swells out of nothing at one end of it, slides across
 * and melts at the other. Behind the drop the new word already stands, ahead of
 * it still the old one, and the seam is under the glass. The text seen outside
 * the glass is the page's own; the canvas paints the same picture only for the
 * glass to bend. At rest there is no canvas and nothing runs.
 */
import { clamp, getGlassEngine, lerp, stepSpring, type GlassView, type Spring } from './liquid-glass/engine'
import type { Work } from './works'

type Role = Work['role']

// Tune live from the console: Scene.word.omega = 8
export const WORD = {
  omega: 8.2,       // rad/s of the drop's travel
  zeta: 0.76,       // 1 has no overshoot
  flick: 0.45,      // how much faster a hard flick sends it
  height: 1.75,     // of the capitals
  width: 1.3,       // of its height
  stretch: 0.34,    // longer at full speed
  squash: 0.16,     // and lower
  speed: 420,       // px/s that counts as full speed
  refract: 18,      // the bend, in the units of the slider's 120 unit lens (it has 37)
  magnify: 0.12,
  dispersion: 0.16, // the coloured fringe
  bevel: 46,
  shadow: 0.16,
  peek: 0.72,       // of its size while the belt only gives under the hand
  creep: 2,         // how far in it comes then, percent of the way
}

export type WordLens = {
  /** The belt has let go for another role; back is true on the way back. force is 0 to 1. */
  turn: (to: Role, back: boolean, force?: number) => void
  /** The belt gives but holds: push is -1 to 1, next the role of the work it leans to. */
  lean: (next: Role, push: number) => void
  stop: () => void
}

/** How far the seam is past the word's ends when the drop starts and arrives. */
const PAST = 5
/** Room round the line for the drop and its shadow. */
const ROOM = { x: 64, y: 34 }

/** line is the title's <p>; its second child holds the word in two spans, the first of them in flow. */
export function createWordLens(line: HTMLElement, first: Role): WordLens {
  const slot = line.children[1] as HTMLElement
  const [near, far] = slot.children as HTMLCollectionOf<HTMLElement>
  const fixed = [line.children[0], line.children[2]] as HTMLElement[]
  const calm = matchMedia('(prefers-reduced-motion: reduce)')

  let role = first      // the word at rest
  let wanted = first    // the one the drop is heading for
  /** While the drop is out: what stands before the seam and after it. */
  let pair: { left: Role; right: Role } | null = null
  const at: Spring = { x: 0, v: 0 }    // of the way, 0 at the left end, 100 at the right
  const size: Spring = { x: 0, v: 0 }  // 0 none, 1 whole
  let peek = 0                         // above 0 while it only peeks out
  let force = 0
  let glass: { canvas: HTMLCanvasElement; view: GlassView } | null = null
  let ink = { bg: '#fff', font: '', letter: '0px', fixed: '', colour: { Product: '', Growth: '' }, cap: 18, grow: 1, widths: { Product: 0, Growth: 0 } }

  const set = (span: HTMLElement, word: Role | '') => {
    if (span.textContent !== word) span.textContent = word
    if (word) span.dataset.role = word
  }

  const plain = (word: Role) => {
    role = wanted = word
    pair = null
    peek = 0
    set(near, word)
    set(far, '')
    near.style.cssText = far.style.cssText = slot.style.width = ''
  }

  const measure = () => {
    const style = getComputedStyle(line)
    const probe = document.createElement('canvas').getContext('2d')!
    const font = `700 ${style.fontSize} ${style.fontFamily}`
    probe.font = font
    probe.letterSpacing = style.letterSpacing === 'normal' ? '0px' : style.letterSpacing
    const width = (word: Role) => probe.measureText(word).width
    ink = {
      bg: getComputedStyle(document.body).backgroundColor,
      font,
      fixed: `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`,
      letter: probe.letterSpacing,
      colour: { Product: style.getPropertyValue('--role-product').trim() || style.color, Growth: style.getPropertyValue('--role-growth').trim() || style.color },
      cap: probe.measureText('H').actualBoundingBoxAscent,
      // The drop's sizes in px are for a title up to 25px; a bigger one has them bigger too.
      grow: Math.max(1, parseFloat(style.fontSize) / 25),
      widths: { Product: width('Product'), Growth: width('Growth') },
    }
  }

  /** The way's two ends from the slot's middle: just before the word on the right, just past the one on the left. */
  const ends = () => ({ from: -ink.widths[pair!.right] / 2 - PAST * ink.grow, to: ink.widths[pair!.left] / 2 + PAST * ink.grow })

  /** Where the drop's middle is, from the slot's left edge; it is the seam too. */
  const seam = () => {
    const { from, to } = ends()
    return slot.getBoundingClientRect().width / 2 + lerp(from, to, at.x / 100)
  }

  /** The words and the width of their place, for where the drop is now. */
  const lay = () => {
    if (!pair) return
    set(near, pair.right)
    set(far, pair.left)
    const width = lerp(ink.widths[pair.right], ink.widths[pair.left], at.x / 100)
    slot.style.width = `${width}px`
    const x = seam()
    for (const [span, word, side] of [[near, pair.right, 'right'], [far, pair.left, 'left']] as const) {
      const own = ink.widths[word]
      const start = (width - own) / 2
      span.style.left = `${start}px`
      const cut = side === 'left' ? `-50% ${start + own - x}px -50% -8px` : `-50% -8px -50% ${x - start}px`
      span.style.clipPath = `inset(${cut})`
    }
  }

  /** What is behind the glass: the page's ground and the line on it, as the page shows them. */
  const paint = (ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement, width: number, height: number) => {
    const from = canvas.getBoundingClientRect()
    ctx.fillStyle = ink.bg
    ctx.fillRect(0, 0, width, height)
    ctx.textBaseline = 'alphabetic'
    ctx.letterSpacing = ink.letter
    const range = document.createRange()
    const write = (span: HTMLElement, font: string, colour: string) => {
      if (!span.firstChild) return
      range.selectNodeContents(span)
      const box = range.getBoundingClientRect()
      ctx.font = font
      const m = ctx.measureText(span.textContent!)
      ctx.fillStyle = colour
      ctx.fillText(span.textContent!, box.left - from.left, box.top - from.top + (box.height - m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2 + m.fontBoundingBoxAscent)
    }
    for (const span of fixed) write(span, ink.fixed, getComputedStyle(span).color)
    if (!pair) return
    const x = slot.getBoundingClientRect().left - from.left + seam()
    for (const [span, word, side] of [[near, pair.right, 'right'], [far, pair.left, 'left']] as const) {
      ctx.save()
      ctx.beginPath()
      ctx.rect(side === 'left' ? 0 : x, 0, side === 'left' ? x : width - x, height)
      ctx.clip()
      write(span, ink.font, ink.colour[word])
      ctx.restore()
    }
  }

  const drop = () => {
    if (!glass) return
    getGlassEngine()?.remove(glass.view)
    glass.canvas.remove()
    glass = null
  }

  const finish = () => {
    if (!pair) return
    const word = at.x < 50 ? pair.right : pair.left
    const gone = glass
    glass = null
    plain(word)
    if (!gone) return
    gone.canvas.remove()
    // (The engine is in the middle of its list of glass: it lets go of this one after.)
    queueMicrotask(() => getGlassEngine()?.remove(gone.view))
  }

  const target = () => (pair!.left === wanted ? 100 : 0)

  const make = () => {
    const engine = getGlassEngine()
    if (!engine) return false
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')
    if (!ctx) return false
    canvas.setAttribute('aria-hidden', 'true')
    canvas.className = 'headline__glass'
    line.append(canvas)
    const view: GlassView = {
      canvas,
      ctx,
      dirty: false,
      visible: true,
      step: (dt) => {
        if (!pair || glass?.view !== view) return false
        const from = peek ? (pair.left === role ? 100 : 0) : 0
        const to = peek ? from + Math.sign(50 - from) * WORD.creep * peek : target()
        const travels = stepSpring(at, to, { omega: WORD.omega * (1 + WORD.flick * force), zeta: WORD.zeta }, dt)
        // Whole while it has a way to go, gone once it is nearly there.
        const whole = peek ? WORD.peek * Math.sqrt(peek) : Math.abs(at.x - to) > 9 ? 1 : 0
        const swells = stepSpring(size, whole, { omega: 17, zeta: 0.66 }, dt)
        lay()
        if (!travels && size.x < 0.03 && !whole) { finish(); return false }
        return travels || swells
      },
      lens: () => {
        const s = clamp(size.x, 0, 1.15)
        if (!pair || s < 0.02) return null
        const room = { x: ROOM.x * ink.grow, y: ROOM.y * ink.grow }
        const speed = clamp((Math.abs(at.v) / 100) * (ends().to - ends().from) / (WORD.speed * ink.grow))
        const h = ink.cap * WORD.height
        const unit = (h / 120) * s
        const hx = (h * WORD.width * (1 + WORD.stretch * speed) * s) / 2
        const hy = (h * (1 - WORD.squash * speed) * s) / 2
        // (Room for the longer word, so that the canvas keeps its size as the line changes.)
        const width = Math.ceil(line.offsetWidth - slot.offsetWidth + Math.max(ink.widths.Product, ink.widths.Growth)) + 2 * room.x
        const height = line.offsetHeight + 2 * room.y
        const x = slot.offsetLeft + seam()
        const y = slot.offsetTop + slot.offsetHeight / 2
        const box = line.getBoundingClientRect()
        const colour = getGlassEngine()!.resolveColor(ink.bg).slice(0, 3) as [number, number, number]
        return {
          left: -room.x,
          top: -room.y,
          width,
          height,
          unit,
          cx: room.x + x,
          cy: room.y + y,
          hx,
          hy,
          radius: 999,
          bodyX: 0,
          bevel: WORD.bevel * ink.grow,
          shadow: WORD.shadow * clamp(s),
          shadowSoftness: 30 * ink.grow,
          shadowOffset: 18 * ink.grow,
          strength: Math.max(clamp(s), 1e-4),
          color: colour,
          surface: colour,
          edgeClear: 0,
          refraction: {
            paint: (back) => paint(back, canvas, width, height),
            front: false,
            refract: WORD.refract * ink.grow,
            magnify: WORD.magnify,
            dispersion: WORD.dispersion,
            blurCenter: 0,
            blurEdge: 0.6,
            frost: 0,
          },
          cursorLight: true,
          pointerLight: false,
          screenX: box.left + x,
          screenY: box.top + y,
        }
      },
      lost: () => {
        if (pair) plain(wanted)
        queueMicrotask(drop)
      },
    }
    glass = { canvas, view }
    engine.add(view)
    return true
  }

  const wake = () => {
    if (!glass) return
    glass.view.repaint = true
    getGlassEngine()?.wake()
  }

  /** Sends the drop out towards `to`, or says it cannot be. */
  const open = (to: Role, way: number) => {
    if (calm.matches || !line.offsetParent) return false
    measure()
    pair = way > 0 ? { left: to, right: role } : { left: role, right: to }
    at.x = way > 0 ? 0 : 100
    at.v = size.x = size.v = 0
    if (!glass && !make()) { pair = null; return false }
    lay()
    return true
  }

  plain(first)
  // Its program is made ready before the first change needs it.
  getGlassEngine()?.prepare([])

  return {
    turn: (to, back, hard = 0) => {
      force = hard
      if (!pair) {
        if (to === role) return
        wanted = to
        if (!open(to, back ? -1 : 1)) return plain(to)
      } else {
        // Out already, peeking or on its way: it goes on, or back, from where it is.
        peek = 0
        wanted = to
      }
      wake()
    },
    lean: (next, push) => {
      const much = Math.min(1, Math.abs(push))
      if (!pair) {
        if (next === role || much < 0.08) return
        wanted = role
        if (!open(next, Math.sign(push))) return
      } else if (!peek && !(wanted === role && much > 0 && next !== role)) return // on its way
      peek = next === role ? 0 : much
      wake()
    },
    stop: () => {
      drop()
      plain(wanted)
    },
  }
}
