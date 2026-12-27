/*
 * The page's taps felt in the hand, named for the moment and not for how long
 * they last. A browser that can play haptics (WICG Web Haptics, none yet) is
 * asked for them; else a touch device that can vibrate (Android) does; else
 * nothing. An iPhone does neither: see haptic-tap.tsx.
 */
export type Moment =
  | 'align' // a work settles in the phone
  | 'tick'  // another section, the case opens or closes
  | 'edge'  // the pull has gone far enough to close the sheet

const MS: Record<Moment, number> = { align: 8, tick: 10, edge: 14 }
const APART = 80 // ms; never more often

type Feeling = Navigator & { playHaptics?: (moment: Moment) => unknown }

let last = -Infinity

export function haptic(moment: Moment) {
  const now = performance.now()
  if (now - last < APART) return
  last = now
  try {
    const device = navigator as Feeling
    if (device.playHaptics) device.playHaptics(moment)
    // Chrome refuses to vibrate, and says so, until the page has been touched.
    else if (matchMedia('(pointer: coarse)').matches && device.userActivation?.hasBeenActive !== false) device.vibrate?.(MS[moment])
  } catch {
    // A tap that is not felt is no error.
  }
}
