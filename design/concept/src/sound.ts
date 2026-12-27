/*
 * What a computer with a mouse or a trackpad hears in place of the haptics it
 * does not have (haptics.ts), after the Digital Crown of an Apple Watch: light
 * ticks as the belt really travels, fast and then spread out as it slows, a
 * fuller click as a work seats, and the down and up of a button for a tap.
 *
 * Nothing is loaded. Each click is made as it is played, the way a small hard
 * thing rings: a contact of under a millisecond sets off a few damped, not
 * quite harmonic resonances, with one or two faint reflections so that it
 * sits in a room. No two are alike.
 *
 * A browser lets a page sound only once it has been clicked or a key pressed;
 * scrolling does not count. Until then, and while hidden, a click is dropped.
 */

type Mode = [hz: number, ms: number, gain: number] // ms: until it has all but died
type Voice = { strike: number; modes: Mode[]; body: Mode; shelf: number; bright: number }

const VOICES = {
  // tiny, dry, crisp
  Crown: { strike: 0.35, shelf: 6500, bright: 0.55, body: [520, 7, 0.16], modes: [[3100, 3.4, 1], [4370, 2.8, 0.7], [5620, 2.2, 0.5], [7240, 1.7, 0.3], [8850, 1.5, 0.18]] },
  // rounder and clearer
  Glass: { strike: 0.5, shelf: 7000, bright: 0.6, body: [640, 9, 0.14], modes: [[2850, 6, 1], [4110, 5, 0.5], [5480, 3.6, 0.3], [6930, 2.6, 0.14]] },
  // muted, woody, low
  Soft: { strike: 0.8, shelf: 3000, bright: 0.35, body: [340, 10, 0.7], modes: [[1120, 5, 1], [1790, 3.6, 0.6], [2660, 2.4, 0.3], [3720, 1.6, 0.12]] },
} satisfies Record<string, Voice>
export type VoiceName = keyof typeof VOICES

export const SOUND = {
  on: true,                     // Scene.sound(false) says otherwise, and is remembered
  voice: 'Crown' as VoiceName,  // on localhost, keys 1, 2, 3 try the others
  detents: 6,                   // ticks on the way from one work to the next
  apart: 0.018,                 // s, the closest two ticks may come
  seat: 0.04,                   // works short of its place where a work clicks in
  fast: 4,                      // works a second, at which a tick is at its loudest and brightest
  // Peaks in dBFS. `pitch` scales the resonances, `body` the low knock.
  tick: { slow: -36, fast: -32, pitch: 1, body: 1, long: 1 },
  seated: { db: -27, pitch: 0.78, body: 2.4, long: 1.35 },
  give: { db: -37, pitch: 1.05, body: 0.6, long: 0.8 },
  back: { db: -35, pitch: 0.72, body: 1.4, long: 1 },
  open: { db: -27, pitch: 0.74, body: 2, long: 1.3, up: { db: -31, pitch: 1 } },
  close: { db: -28, pitch: 0.6, body: 2.4, long: 1.3, up: { db: -32, pitch: 0.8 } },
  lift: [35, 60],               // ms between a button's down and its up
  vary: { mode: 3, level: 1.5, pitch: 0.015 }, // ± dB, dB, share
}

type Hit = { db: number; pitch: number; body: number; long: number; bright?: number }

const either = (by: number) => by * (Math.random() * 2 - 1)
const amp = (db: number) => 10 ** (db / 20)

/** One click, left and right, at its peak of `hit.db`. */
export function strike(rate: number, name: VoiceName, hit: Hit): [Float32Array<ArrayBuffer>, Float32Array<ArrayBuffer>] {
  const voice: Voice = VOICES[name]
  const pitch = hit.pitch * (1 + either(SOUND.vary.pitch))
  const modes: Mode[] = [...voice.modes, [voice.body[0], voice.body[1], voice.body[2] * hit.body]]
  const dry = new Float32Array(Math.round(rate * 0.001 * (3 + hit.long * Math.max(...modes.map((mode) => mode[1])) * 1.6)))

  // The contact: a breath of noise, rounded at both ends.
  const contact = new Float32Array(Math.round(rate * voice.strike * 0.001))
  for (let i = 0; i < contact.length; i++) contact[i] = (Math.random() * 2 - 1) * Math.sin((Math.PI * (i + 0.5)) / contact.length) ** 2

  for (const [hz, ms, gain] of modes) {
    const w = (2 * Math.PI * Math.min(hz * pitch, rate * 0.45)) / rate
    const r = Math.exp(-3.45 / (rate * ms * hit.long * 0.001))
    const level = gain * amp(either(SOUND.vary.mode))
    // Half a tap of its own, so that the strike point shapes it only in part.
    let one = 0
    let two = 0
    for (let i = 0; i < dry.length; i++) {
      const x = (i === 0 ? 0.5 : 0) + (i < contact.length ? (contact[i] * 2) / Math.sqrt(contact.length) : 0)
      const y = x * Math.sin(w) + 2 * r * Math.cos(w) * one - r * r * two
      two = one
      one = y
      dry[i] += y * level
    }
  }

  // Less of the top, so that it is not shrill; a soft start and a silent end.
  const pole = 1 - Math.exp((-2 * Math.PI * voice.shelf) / rate)
  const bright = hit.bright ?? voice.bright
  const attack = rate * 0.0004
  const tail = rate * 0.002
  let low = 0
  let peak = 0
  for (let i = 0; i < dry.length; i++) {
    low += pole * (dry[i] - low)
    const soft = i < attack ? Math.sin(((i / attack) * Math.PI) / 2) ** 2 : 1
    dry[i] = (low + bright * (dry[i] - low)) * soft * Math.min(1, (dry.length - 1 - i) / tail)
    peak = Math.max(peak, Math.abs(dry[i]))
  }

  const scale = amp(hit.db + either(SOUND.vary.level)) / (peak || 1)
  const length = dry.length + Math.round(rate * 0.009)
  const ear = (echoes: [ms: number, db: number][]) => {
    const out = new Float32Array(length)
    for (let i = 0; i < dry.length; i++) out[i] = dry[i] * scale
    for (const [ms, db] of echoes) {
      const late = Math.round(rate * ms * 0.001)
      for (let i = 0; i < dry.length; i++) out[i + late] += dry[i] * scale * amp(db)
    }
    return out
  }
  return [ear([[3.4, -23], [7.1, -27]]), ear([[4.3, -24], [8.6, -28]])]
}

const computer = typeof window === 'undefined' ? null : matchMedia('(hover: hover) and (pointer: fine) and (min-width: 601px)')
const KEPT = 'sound'
const CHOSEN = 'sound-voice'

const read = (key: string) => {
  try {
    return localStorage.getItem(key)
  } catch {
    return null // storage is shut: the switches in the code hold
  }
}
const keep = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value)
  } catch {
    // Not remembered, then.
  }
}

let on = read(KEPT) === null ? SOUND.on : read(KEPT) === 'on'
let voice: VoiceName = (import.meta.env.DEV && Object.keys(VOICES).find((name) => name === read(CHOSEN)) as VoiceName) || SOUND.voice
let audio: AudioContext | null = null
let ticked = -Infinity // when the last tick sounds, on the audio clock

/** Scene.sound(true | false) */
export function sound(wanted: boolean) {
  on = wanted
  keep(KEPT, wanted ? 'on' : 'off')
}

const heard = () => (on && computer?.matches && !document.hidden && audio?.state === 'running' ? audio : null)

function play(hit: Hit, when: number) {
  const out = heard()
  if (!out) return
  const [left, right] = strike(out.sampleRate, voice, hit)
  const buffer = out.createBuffer(2, left.length, out.sampleRate)
  buffer.copyToChannel(left, 0)
  buffer.copyToChannel(right, 1)
  const source = out.createBufferSource()
  source.buffer = buffer
  source.connect(out.destination)
  source.start(when)
}

const soon = () => (audio?.currentTime ?? 0) + 0.005

/**
 * The belt has moved from `was` to `pos` (in works) over the last `dt` seconds,
 * heading for `target`: a tick for each detent passed, timed to when in the
 * frame it was passed. The work's own place is left to the click of seating.
 */
export function travel(was: number, pos: number, target: number, dt: number) {
  if (!heard() || pos === was) return
  const n = SOUND.detents
  const up = pos > was
  const from = up ? Math.floor(was * n) + 1 : Math.ceil(was * n) - 1
  const speed = Math.min(1, Math.abs(pos - was) / dt / SOUND.fast)
  const { slow, fast, ...tick } = SOUND.tick
  for (let k = from; up ? k <= pos * n : k >= pos * n; k += up ? 1 : -1) {
    if (Math.abs(k / n - target) < 1e-6) continue
    const when = soon() + ((k / n - was) / (pos - was)) * dt
    if (when - ticked < SOUND.apart) continue
    ticked = when
    const bright: number = VOICES[voice].bright
    play({ ...tick, db: slow + (fast - slow) * speed, bright: bright * (0.6 + 0.6 * speed) }, when)
  }
}

export const seated = () => play(SOUND.seated, soon())
export const give = () => play(SOUND.give, soon())
export const back = () => play(SOUND.back, soon())

/** A button's down and, a moment later, its lighter up. */
export function tap(way: 'open' | 'close') {
  const { up, ...down } = SOUND[way]
  const [least, most] = SOUND.lift
  play(down, soon())
  play({ ...down, ...up, body: down.body / 2 }, soon() + (least + Math.random() * (most - least)) / 1000)
}

if (computer) {
  const unlock = () => {
    // (A key that does not count as a touch of the page, Escape, would only draw a warning.)
    if (!on || !computer.matches || navigator.userActivation?.isActive === false) return
    audio ??= new AudioContext()
    if (audio.state === 'suspended') void audio.resume().catch(() => {})
  }
  addEventListener('pointerdown', unlock, true)
  addEventListener('keydown', unlock, true)
  document.addEventListener('visibilitychange', () => {
    if (!audio) return
    void (document.hidden ? audio.suspend() : audio.resume()).catch(() => {})
  })

  // Only on localhost, to choose the voice by ear: keys 1, 2, 3.
  if (import.meta.env.DEV) {
    let label: HTMLElement | null = null
    let gone = 0
    addEventListener('keydown', (event) => {
      const name = (Object.keys(VOICES) as VoiceName[])[Number(event.key) - 1]
      if (!name || event.metaKey || event.ctrlKey || event.altKey) return
      voice = name
      keep(CHOSEN, name)
      label ??= document.body.appendChild(document.createElement('div'))
      label.style.cssText = 'position:fixed;left:12px;bottom:12px;z-index:99;font:13px system-ui;color:#8e8e93;pointer-events:none'
      label.textContent = `${event.key} ${name}`
      clearTimeout(gone)
      gone = window.setTimeout(() => { label?.remove(); label = null }, 1000)
      window.setTimeout(seated, 40) // to hear it
    })
  }
}
