import React, { memo } from 'react'
import type { FretData } from '../engine/types'

interface FretProps {
  data: FretData
  isOpenString?: boolean
  /** True while this exact fret is the one currently sounding during playback */
  isPlaying?: boolean
  onPlay: (noteName: string) => void
}

/**
 * Fret — renders a single fret cell on the guitar string.
 *
 * Visual states:
 *  - Root: amber, emphasized
 *  - Active (in scale/chord): blue, filled dot with the note letter
 *  - Inactive: no dot normally, but a faint gray preview dot appears on
 *    hover/click so every position on the neck stays explorable and always
 *    gives feedback — just like a real guitar, any fret makes a sound
 *  - Open string (fret 0): its letter is ALWAYS shown (muted when inactive)
 *    so the player never loses track of which physical string a row is
 *  - Playing: a white pulsing ring is added on top of the above while this
 *    exact note is the one currently sounding during "▶ Играть" playback
 */
const Fret: React.FC<FretProps> = memo(({ data, isOpenString = false, isPlaying = false, onPlay }) => {
  const { noteName, pitchClass, isActive, isRoot, finger } = data

  const handleClick = () => {
    onPlay(noteName)
  }

  const dotBase =
    'flex items-center justify-center rounded-full text-xs font-bold select-none transition-all duration-150 cursor-pointer'
  const dotSize = 'w-7 h-7'

  const playingRing = isPlaying ? 'ring-4 ring-white shadow-lg shadow-white/70 scale-125 z-20' : ''

  const dotColors = isRoot
    ? `bg-amber-400 text-gray-900 shadow-md shadow-amber-300/50 ring-2 ring-amber-300 ${isPlaying ? '' : 'scale-110'}`
    : isActive
      ? 'bg-sky-500 text-white shadow-md shadow-sky-500/40 hover:bg-sky-400'
      : isOpenString
        ? 'bg-gray-800 text-gray-500 border border-gray-700'
        : 'bg-transparent text-gray-500 opacity-0 hover:opacity-100 hover:bg-gray-700/70 border border-gray-600/60'

  const hoverEffect =
    !isActive && !isOpenString
      ? ''
      : isRoot
        ? 'hover:scale-125'
        : 'hover:scale-110'

  // Open string column (left of the nut) — always shows a dot with the note letter
  if (isOpenString) {
    return (
      <div className="flex items-center justify-center w-10 flex-shrink-0">
        <div
          className={`${dotBase} ${dotSize} ${dotColors} ${hoverEffect} ${playingRing}`}
          onClick={handleClick}
          title={noteName}
        >
          {pitchClass}
        </div>
      </div>
    )
  }

  return (
    <div className="relative flex items-center justify-center flex-1 h-full border-r border-gray-600/50 last:border-r-0 group">
      {/* Fret wire (vertical line) is rendered as the right border above */}
      <div
        className={`${dotBase} ${dotSize} ${dotColors} ${hoverEffect} ${playingRing} absolute`}
        onClick={handleClick}
        title={noteName}
      >
        {pitchClass}
        {/* Which finger frets this note in the current chord shape */}
        {isActive && finger != null && (
          <span
            className="absolute -bottom-1.5 -right-1.5 w-4 h-4 rounded-full bg-gray-950 text-white
              text-[10px] font-bold flex items-center justify-center border border-gray-500 shadow"
          >
            {finger}
          </span>
        )}
      </div>
    </div>
  )
})

Fret.displayName = 'Fret'

export default Fret
