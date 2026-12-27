/* What stands around the phone: the title above it, the logo under it, then the
   company line at the foot of the window. */

import { useLayoutEffect, useRef, useState } from 'react'

import type { Work } from './works'

const COMPANY = 'https://aplikacja.ceidg.gov.pl/ceidg/ceidg.public.ui/SearchDetails.aspx?Id=a3847b43-9b0c-48a3-9d44-205eeeb48f9d'

/**
 * The title above the phone. Its middle word follows the work in the phone, the
 * way iOS turns a number over: the old word leaves upwards and the new one comes
 * from below, or the other way round on the way back.
 */
export function Headline({ role, back }: { role: Work['role']; back: boolean }) {
  // The word that is leaving, and a count that starts the two animations anew.
  const [word, setWord] = useState({ now: role, was: null as Work['role'] | null, turn: 0 })
  if (word.now !== role) setWord({ now: role, was: word.now, turn: word.turn + 1 })

  // The place for the word is as wide as the word, and glides there, so the
  // words on both sides move with it.
  const current = useRef<HTMLSpanElement>(null)
  const [width, setWidth] = useState<number>()
  useLayoutEffect(() => {
    const span = current.current!
    const measure = () => setWidth(span.getBoundingClientRect().width)
    measure()
    const watch = new ResizeObserver(measure) // the window and the font change it too
    watch.observe(span)
    return () => watch.disconnect()
  }, [word.turn])

  return (
    <div className="headline">
      {/* The page's heading, for screen readers and search: it stays the same. */}
      <h1>Ulad Luch, iOS product and growth designer</h1>
      <p aria-hidden="true" data-back={back || undefined}>
        <span>iOS</span>
        <span className="headline__word" style={{ width }}>
          <span key={word.turn} ref={current} className={word.was ? 'headline__in' : undefined} data-role={word.now}>{word.now}</span>
          {word.was && <span key={-word.turn} className="headline__out" data-role={word.was}>{word.was}</span>}
        </span>
        <span>Designer</span>
      </p>
    </div>
  )
}

export function Mark() {
  return (
    <header className="masthead">
      {/* An empty href reloads the page. */}
      <a className="mark" href="" aria-label="Ulad Luch, reload the page">
        <svg width="26" height="26" viewBox="0 0 32 32" aria-hidden="true">
          <rect x="4.07762" y="8.62601" width="5.89029" height="11.0441" rx="2.94514" transform="rotate(-19.0388 4.07762 8.62601)" />
          <path d="M21.6327 18.3711C22.2144 17.7429 22.8528 17.3737 23.6775 17.4289C25.393 17.5441 26.4519 19.4579 25.6023 20.9651C25.3008 21.4999 24.7184 22.1161 24.0698 22.6851C23.4048 23.2685 22.6058 23.8577 21.8095 24.3319C19.3467 25.7983 16.2598 26.4867 13.3954 26.2096C11.984 26.073 11.0403 25.8552 10.482 25.0269C9.60389 23.7238 10.14 21.9217 11.6501 21.4006C11.8603 21.3281 12.0648 21.2828 12.3258 21.2811C12.5563 21.2796 12.8152 21.3131 13.1284 21.3616C16.3454 21.8592 19.3922 20.7905 21.6327 18.3711Z" />
          <path d="M16.394 4.27461C17.94 3.7412 19.6156 4.58113 20.1483 6.12479L21.8421 11.0331C22.3748 12.5768 21.5738 14.2713 20.0279 14.8049C18.4818 15.3384 16.8064 14.4984 16.2737 12.9547L14.5799 8.04636C14.0472 6.50264 14.848 4.80812 16.394 4.27461Z" />
        </svg>
      </a>
    </header>
  )
}

export function Colophon() {
  return (
    <footer className="colophon">
      <p><a href={COMPANY} target="_blank" rel="noopener noreferrer">Luch Dev, NIP: PL1133202275</a>, © 2026</p>
    </footer>
  )
}
