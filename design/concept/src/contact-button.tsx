import { HapticTap } from './haptic-tap'
import { contactIcon } from './icons'
import { GlassButton } from './liquid-glass/glass-button'

/** The round blue button of a toolbar: writes an email. */
export function ContactButton() {
  return (
    <GlassButton asChild material="tinted">
      <a className="contact" href="mailto:hello@luch.dev" aria-label="Contact me" title="Contact me">{contactIcon}<HapticTap href="mailto:hello@luch.dev" /></a>
    </GlassButton>
  )
}
