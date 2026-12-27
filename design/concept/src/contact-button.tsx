import { GlassButton } from './liquid-glass/glass-button'

/** The blue button of a toolbar: writes an email. */
export function ContactButton() {
  return (
    <GlassButton asChild material="tinted">
      <a className="contact" href="mailto:hello@luch.dev">Contact me</a>
    </GlassButton>
  )
}
