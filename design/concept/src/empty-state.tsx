/*
 * What the sections with nothing in them yet show. The words are placeholders.
 */
import { aboutIcon, blogIcon, conceptsIcon, contactIcon } from './icons'

const EMPTY: Record<string, { icon: React.ReactNode; title: string; text: React.ReactNode }> = {
  blog: { icon: blogIcon, title: 'No Posts Yet', text: 'Notes on design will appear here.' },
  concepts: { icon: conceptsIcon, title: 'No Concepts Yet', text: 'Design experiments will appear here.' },
  about: { icon: aboutIcon, title: 'Nothing Here Yet', text: 'A few words about me will appear here.' },
  contact: { icon: contactIcon, title: 'Get in Touch', text: <a href="mailto:hello@luch.dev">hello@luch.dev</a> },
}

export function EmptyState({ section }: { section: string }) {
  const { icon, title, text } = EMPTY[section]
  return (
    <div className="empty">
      {icon}
      <h2>{title}</h2>
      <p>{text}</p>
    </div>
  )
}
