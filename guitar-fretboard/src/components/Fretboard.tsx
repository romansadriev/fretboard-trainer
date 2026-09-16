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
  /** True in chord mode while a real fingering is shown — enables the ×/finger legend items */
  showFingeringLegend: boolean
}

/**
 * Fretboard — the main fretboard visualization component.
 *
 * Renders:
 *  1. A colour legend, so a first-time user never has to guess what a dot means
 *  2. Fret number labels (top row)
 *  3. Fret position markers (dots at 3, 5, 7, 9, 12, ...)
 *  4. Every string, high string at the top (the player's view from the front)
 *     NOTE: matrix[0] = low E (thickest), matrix[last] = high E (thinnest)
 *  5. A "now playing" caption that names the sounding note, fret and string
 *
 * Layout invariant: the fret-number row, the neck itself and the inlay-marker
 * row must share the same leading gutters (string number + open-string column
 * + nut) AND the same horizontal padding. They used to differ by the neck
 * box's own `px-2`, which slid every fret number eight pixels away from the
 * dot it labels — right at the nut, where a beginner reads them most.
 *
 * The component is purely presentational — no music logic, no tonal.js imports.
 */
const Fretboard: React.FC<FretboardProps> = memo(
  ({ matrix, fretCount, onPlayNote, playingNote, language, showFingeringLegend }) => {
    const t = TRANSLATIONS[language].fretboard

    // Render high strings at top (reverse the string order for display)
    const stringsTopToBottom = [...matrix].reverse()

    // Fret numbers to display: 0 (open) then 1..fretCount
    const fretNumbers = Array.from({ length: fretCount + 1 }, (_, i) => i)

    // String numbering convention: the highest-pitched string is "1st".
    const displayStringNumber = playingNote !== null ? matrix.length - playingNote.stringIndex : null

    /** String-number gutter + open-string column + nut — identical on every row. */
    const gutter = (
      <>
        <div className="w-6 flex-shrink-0" />
        <div className="w-10 flex-shrink-0" />
        <div className="w-2 flex-shrink-0" />
      </>
    )

    return (
      <div className="w-full overflow-x-auto">
        <div className="min-w-[860px]">
          {/* ── Legend: always visible, right next to the neck it explains ── */}
          <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-400">
            <span className="flex items-center gap-1.5">
              <span className="w-3.5 h-3.5 rounded-full bg-amber-400 ring-2 ring-amber-300" />
              {t.legendRoot}
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3.5 h-3.5 rounded-full bg-sky-500" />
              {t.legendNote}
            </span>
            {showFingeringLegend && (
              <>
                <span className="flex items-center gap-1.5">
                  <span className="w-3.5 h-3.5 rounded-full bg-gray-950 border border-gray-500 text-[9px] font-bold flex items-center justify-center text-white">
                    2
                  </span>
                  {t.legendFinger}
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-3.5 text-center font-bold text-gray-400">×</span>
                  {t.legendMuted}
                </span>
              </>
            )}
            <span className="text-gray-500">{t.legendClick}</span>
          </div>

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
          <div className="flex items-center mb-1 px-2">
            {gutter}
            <div className="flex flex-1">
              {fretNumbers.slice(1).map((n) => (
                <div key={n} className="flex-1 text-center text-xs text-gray-400 font-mono">
                  {n}
                </div>
              ))}
            </div>
          </div>

          {/* ── Strings ── */}
          <div className="bg-amber-950/30 rounded-xl border border-amber-900/40 shadow-2xl px-2 py-3">
            {stringsTopToBottom.map((stringData) => (
              <GuitarString
                key={stringData.stringIndex}
                data={stringData}
                stringNumber={matrix.length - stringData.stringIndex}
                onPlayNote={onPlayNote}
                playingFretIndex={
                  playingNote?.stringIndex === stringData.stringIndex ? playingNote.fretIndex : null
                }
              />
            ))}
          </div>

          {/* ── Fret position markers (dots) ── */}
          <div className="flex items-start mt-2 px-2">
            {gutter}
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
  },
)

Fretboard.displayName = 'Fretboard'

export default Fretboard
