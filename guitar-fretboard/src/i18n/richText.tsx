import React from 'react'

/**
 * Renders a plain-data help string into JSX, turning `**bold**` markers into
 * `<b>` tags. Keeps translation strings in strings.ts as plain data (easy to
 * translate/diff) while still allowing emphasis in the rendered help text.
 */
export function renderRichText(text: string): React.ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*)/g)
  return parts.map((part, i) =>
    part.startsWith('**') && part.endsWith('**') ? (
      <b key={i}>{part.slice(2, -2)}</b>
    ) : (
      <React.Fragment key={i}>{part}</React.Fragment>
    ),
  )
}
