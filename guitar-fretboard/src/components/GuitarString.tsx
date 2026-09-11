import React, { memo } from 'react'
import type { StringData } from '../engine/types'
import Fret from './Fret'

interface GuitarStringProps {
  data: StringData
  onPlayNote: (noteName: string) => void
  /** Fret index currently sounding on THIS string during playback, or null */
  playingFretIndex: number | null
}

/**
 * GuitarString — renders one guitar string as a horizontal row.
 *
 * Layout:
 *  [Open string dot] | [Nut] | [Fret 1] [Fret 2] ... [Fret N]
 *
 * The string line runs through the center, fret dots sit on top.
 */
const GuitarString: React.FC<GuitarStringProps> = memo(({ data, onPlayNote, playingFretIndex }) => {
  const { frets, stringIndex, isMuted } = data

  // String thickness increases from high strings (index 5) to low strings (index 0)
  // String index 0 = lowest (thickest), index 5 = highest (thinnest)
  const stringThicknesses = ['h-[3px]', 'h-[2.5px]', 'h-[2px]', 'h-[1.5px]', 'h-[1px]', 'h-[1px]']
  const stringThickness = stringThicknesses[stringIndex] ?? 'h-[1.5px]'

  // Open string (fret 0)
  const openFret = frets[0]
  // Fretted notes (fret 1+)
  const frettedFrets = frets.slice(1)

  return (
    <div className={`relative flex items-center w-full h-12 group ${isMuted ? 'opacity-45' : ''}`}>
      {/* Open string section (left of nut) */}
      <div className="relative flex items-center w-10 flex-shrink-0 h-full">
        {/* String line segment before nut */}
        <div className={`absolute left-0 right-0 ${stringThickness} bg-gray-400 top-1/2 -translate-y-1/2`} />
        {/* Open note dot — or an "×" when the current chord shape skips this string */}
        <div className="relative z-10 w-full flex items-center justify-center">
          {isMuted ? (
            <span
              className="w-7 h-7 flex items-center justify-center text-lg font-bold text-gray-400 select-none"
              title={data.openNote}
            >
              ×
            </span>
          ) : (
            <Fret data={openFret} isOpenString isPlaying={playingFretIndex === 0} onPlay={onPlayNote} />
          )}
        </div>
      </div>

      {/* Nut */}
      <div className="w-2 h-10 bg-gray-200 rounded-sm flex-shrink-0 shadow-md" />

      {/* Fretted section */}
      <div className="relative flex flex-1 h-full">
        {/* String line */}
        <div
          className={`absolute left-0 right-0 ${stringThickness} bg-gradient-to-r from-gray-300 via-gray-400 to-gray-500 top-1/2 -translate-y-1/2`}
        />

        {/* Fret cells */}
        {frettedFrets.map((fret) => (
          <Fret
            key={fret.fretIndex}
            data={fret}
            isPlaying={playingFretIndex === fret.fretIndex}
            onPlay={onPlayNote}
          />
        ))}
      </div>
    </div>
  )
})

GuitarString.displayName = 'GuitarString'

export default GuitarString
