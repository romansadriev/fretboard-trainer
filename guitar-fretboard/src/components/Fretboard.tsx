import React, { memo } from 'react'
import type { FretboardMatrix, PlaybackNote } from '../engine/types'
import { FRET_MARKERS, DOUBLE_DOT_MARKERS } from '../engine/types'
import GuitarString from './GuitarString'
import type { Language } from '../i18n/language'
import { TRANSLATIONS } from '../i18n/strings'

interface FretboardProps {
  matrix: FretboardMatrix
  fretCount: number
  onPlayNote: (noteName: string) => void
  /** The exact note currently sounding during "▶ Play" playback, or null when idle */
  playingNote: PlaybackNote | null
  language: Language
}

/**
 * Fretboard — the main guitar fretboard visualization component.
 *
 * Renders:
 *  1. Fret number labels (top row)
 *  2. Fret position markers (dots at 3, 5, 7, 9, 12, ...)
 *  3. All 6 guitar strings (high strings at top, low at bottom — standard notation view)
 *     NOTE: matrix[0] = low E (thickest), matrix[5] = high E (thinnest)
 *     We render strings in reverse order so high E is at top (player's perspective from front)
 *  4. A "now playing" caption and a persistent color legend, always visible right next
 *     to the neck itself — so a first-time user never has to scroll or guess what a
 *     color or a highlighted dot means
 *
 * The component is purely presentational — no music logic, no tonal.js imports.
 */
const Fretboard: React.FC<FretboardProps> = memo(({ matrix, fretCount, onPlayNote, playingNote, language }) => {
  const t = TRANSLATIONS[language].fretboard

  // Render high strings at top (reverse the string order for display)
  const stringsTopToBottom = [...matrix].reverse()

  // Fret numbers to display: 0 (open) then 1..fretCount
  const fretNumbers = Array.from({ length: fretCount + 1 }, (_, i) => i)

  // String numbering convention: highest index (lowest-numbered string, e.g.
  // "1st string") down to 0 (highest-numbered string, e.g. "6th"/"4th") —
  // generalizes to any string count (6 for guitar, 4 for bass/ukulele).
  const displayStringNumber = playingNote !== null ? matrix.length - playingNote.stringIndex : null

  return (
    <div className="w-full overflow-x-auto">
      <div className="min-w-[800px]">
        {/* ── Now-playing caption: always reserves space so the layout doesn't jump ── */}
        <div className="mb-2 h-9 flex items-center">
          {playingNote && displayStringNumber !== null ? (
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/10 border border-white/30 text-sm text-white animate-pulse">
              <span className="w-2.5 h-2.5 rounded-full bg-white shadow-[0_0_8px_2px_rgba(255,255,255,0.8)]" />
              {t.nowPlayingPrefix} <b>{playingNote.noteName}</b>
              {t.nowPlayingSuffix(playingNote.fretIndex, playingNote.fretIndex === 0, displayStringNumber)}
            </div>
          ) : (
            <div className="text-xs text-gray-500">{t.hint}</div>
          )}
        </div>

        {/* ── Fret number header ── */}
        <div className="flex items-center mb-1">
          {/* Space for open string column */}
          <div className="w-10 flex-shrink-0" />
          {/* Nut space */}
          <div className="w-2 flex-shrink-0" />
          {/* Fret number labels (1..N) */}
          <div className="flex flex-1">
            {fretNumbers.slice(1).map((n) => (
              <div
                key={n}
                className="flex-1 text-center text-xs text-gray-400 font-mono"
              >
                {n}
              </div>
            ))}
          </div>
        </div>

        {/* ── Guitar strings ── */}
        <div className="bg-amber-950/30 rounded-xl border border-amber-900/40 shadow-2xl px-2 py-3">
          {stringsTopToBottom.map((stringData) => (
            <GuitarString
              key={stringData.stringIndex}
              data={stringData}
              onPlayNote={onPlayNote}
              playingFretIndex={
                playingNote?.stringIndex === stringData.stringIndex ? playingNote.fretIndex : null
              }
            />
          ))}
        </div>

        {/* ── Fret position markers (dots) ── */}
        <div className="flex items-start mt-2">
          {/* Space for open string area */}
          <div className="w-12 flex-shrink-0" />
          {/* Marker dots for frets 1..N */}
          <div className="flex flex-1">
            {fretNumbers.slice(1).map((n) => {
              const isDouble = DOUBLE_DOT_MARKERS.includes(n)
              const isSingle = FRET_MARKERS.includes(n) && !isDouble

              return (
                <div key={n} className="flex-1 flex flex-col items-center gap-0.5">
                  {isDouble ? (
                    <>
                      <div className="w-2 h-2 rounded-full bg-amber-500/70" />
                      <div className="w-2 h-2 rounded-full bg-amber-500/70" />
                    </>
                  ) : isSingle ? (
                    <div className="w-2 h-2 rounded-full bg-gray-500/60" />
                  ) : (
                    <div className="w-2 h-2" /> // empty spacer
                  )}
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
})

Fretboard.displayName = 'Fretboard'

export default Fretboard
