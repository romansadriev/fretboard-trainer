import React from 'react'
import type { ChordShape } from '../engine/types'
import type { UIStrings } from '../i18n/strings'

interface ChordShapeSwitcherProps {
  shapes: ChordShape[]
  selectedIndex: number | null
  onSelect: (index: number | null) => void
  disabled?: boolean
  t: UIStrings['chordsScreen']
}

/** "Открытый" / "Баррэ, 3 лад" — how this grip is held, not just a number. */
function shapeLabel(shape: ChordShape, t: UIStrings['chordsScreen']): string {
  if (shape.kind === 'open') return t.shapeOpen
  if (shape.kind === 'barre') return t.shapeBarre(shape.baseFret)
  return t.shapeAtFret(shape.baseFret)
}

/**
 * ChordShapeSwitcher — picks which real fingering of the chord to show.
 *
 * Chords get fingerings rather than the scale screen's fret-window
 * "positions": you hold a chord all at once, one fret per string, so the
 * useful choice is "which grip", not "which stretch of the neck".
 */
const ChordShapeSwitcher: React.FC<ChordShapeSwitcherProps> = ({
  shapes,
  selectedIndex,
  onSelect,
  disabled,
  t,
}) => {
  const pill = 'px-3.5 py-2 rounded-lg text-xs font-medium transition-colors disabled:opacity-40 disabled:cursor-not-allowed'

  return (
    <div className="px-3 py-3 bg-gray-800/60 rounded-lg border border-gray-700">
      <div className="flex items-center justify-between mb-3 gap-3">
        <label className="text-xs font-medium text-gray-400 uppercase tracking-wider">
          {t.shapeLabel}
        </label>
        <span className="text-[11px] text-gray-500">
          {/* Bass has no grips at all, so the "×/finger" legend would describe
              something that isn't on the neck. */}
          {shapes.length === 0 || selectedIndex === null ? t.shapeAllNotesStatus : t.shapeHint}
        </span>
      </div>

      {shapes.length === 0 ? (
        <p className="text-xs text-gray-400">{t.shapeNoneForInstrument}</p>
      ) : (
        <div className="flex flex-wrap gap-1.5">
          {shapes.map((shape, index) => (
            <button
              key={`${shape.frets.join('-')}`}
              onClick={() => onSelect(index)}
              disabled={disabled}
              className={`${pill} ${
                selectedIndex === index
                  ? 'bg-amber-500 text-gray-900'
                  : 'bg-gray-900 text-gray-300 hover:bg-gray-700'
              }`}
            >
              {shapeLabel(shape, t)}
            </button>
          ))}
          <button
            onClick={() => onSelect(null)}
            disabled={disabled}
            className={`${pill} ${
              selectedIndex === null
                ? 'bg-amber-500 text-gray-900'
                : 'bg-gray-900 text-gray-400 hover:bg-gray-700'
            }`}
          >
            {t.shapeAllNotes}
          </button>
        </div>
      )}
    </div>
  )
}

export default ChordShapeSwitcher
