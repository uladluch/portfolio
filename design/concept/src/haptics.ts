/*
 * The page's taps felt in the hand or heard, named for the moment and not for
 * how long they last. A browser that can play haptics (WICG Web Haptics, none
 * yet) is asked for them; else a touch device that can vibrate (Android) does.
 * A computer with a mouse or a trackpad has neither, and clicks quietly, like a
 * wheel of an iOS picker. An iPhone does none of it: see haptic-tap.tsx.
 *
 * A browser lets a page sound only once it has been clicked or a key pressed;
 * scrolling does not count. Until then, and while hidden, a click is dropped.
 */
export type Moment =
  | 'align' // a work settles in the phone
  | 'tick'  // another section, the case opens or closes
  | 'edge'  // the pull has gone far enough to close the sheet

const MS: Record<Moment, number> = { align: 8, tick: 10, edge: 14 }
const APART = 80 // ms; never more often

// The peak of the click, of full; a moment without one is silent.
const LOUD: Partial<Record<Moment, number>> = { align: 0.065, tick: 0.045 }
const VARY = 0.025 // of pitch and level, from one click to the next, so it is no machine
const SOUND = true // the switch; Scene.sound(false) in the console says otherwise, and is remembered
const KEPT = 'sound'

type Feeling = Navigator & { playHaptics?: (moment: Moment) => unknown }

let last = -Infinity

/** A dull, short burst about 2 kHz over a faint low thump, at a peak of 1. */
export function clickBuffer(audio: BaseAudioContext) {
  const rate = audio.sampleRate
  const buffer = audio.createBuffer(1, Math.round(rate * 0.01), rate)
  const out = buffer.getChannelData(0)
  // Noise through a resonance at 2.1 kHz.
  const w = (2 * Math.PI * 2100) / rate
  const r = 0.9
  let one = 0
  let two = 0
  let peak = 0
  for (let i = 0; i < out.length; i++) {
    const t = i / rate
    const attack = Math.sin((Math.min(1, t / 0.001) * Math.PI) / 2) ** 2
    const tail = Math.min(1, (out.length - 1 - i) / (rate * 0.002)) // ends at nothing
    const ring = (Math.random() * 2 - 1) * (1 - r) + 2 * r * Math.cos(w) * one - r * r * two
    two = one
    one = ring
    const body = (ring * 1.6 + 0.5 * Math.sin(2 * Math.PI * 2100 * t)) * Math.exp(-t / 0.0018)
    const thump = 0.3 * Math.sin(2 * Math.PI * 190 * t) * Math.exp(-t / 0.004)
    out[i] = (body + thump) * attack * tail
    peak = Math.max(peak, Math.abs(out[i]))
  }
  for (let i = 0; i < out.length; i++) out[i] /= peak
  return buffer
}

let audio: AudioContext | null = null
let click: AudioBuffer | null = null

const computer = typeof window === 'undefined' ? null : matchMedia('(hover: hover) and (pointer: fine) and (min-width: 601px)')

const kept = () => {
  try {
    return localStorage.getItem(KEPT)
  } catch {
    return null // storage is shut: the switch in the code holds
  }
}
let on = kept() === null ? SOUND : kept() === 'on'

/** Scene.sound(true | false) */
export function sound(wanted: boolean) {
  on = wanted
  try {
    localStorage.setItem(KEPT, wanted ? 'on' : 'off')
  } catch {
    // Not remembered, then.
  }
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
}

function play(peak: number) {
  if (!on || !computer?.matches || document.hidden || audio?.state !== 'running') return
  const vary = () => 1 + VARY * (Math.random() * 2 - 1)
  const source = audio.createBufferSource()
  const level = audio.createGain()
  source.buffer = click ??= clickBuffer(audio)
  source.playbackRate.value = vary()
  level.gain.value = peak * vary()
  source.connect(level).connect(audio.destination)
  source.start()
}

export function haptic(moment: Moment) {
  const now = performance.now()
  if (now - last < APART) return
  last = now
  try {
    const loud = LOUD[moment]
    if (loud) play(loud)
    const device = navigator as Feeling
    if (device.playHaptics) device.playHaptics(moment)
    // Chrome refuses to vibrate, and says so, until the page has been touched.
    else if (matchMedia('(pointer: coarse)').matches && device.userActivation?.hasBeenActive !== false) device.vibrate?.(MS[moment])
  } catch {
    // A tap that is not felt is no error.
  }
}
