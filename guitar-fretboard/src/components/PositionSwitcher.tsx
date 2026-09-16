import React from 'react'
import type { ScalePosition } from '../engine/types'

interface PositionSwitcherProps {
  label: string
  positions: ScalePosition[]
  selectedIndex: number | null
  onSelect: (index: number | null) => void
  disabled?: boolean
  wholeNeckButtonLabel: string
  wholeNeckStatusLabel: string
  fretsStatusLabel: (start: number, end: number) => string
  fretsTitleLabel: (start: number, end: number) => string
}

/**
 * PositionSwitcher — lets the user narrow the fretboard to one compact,
 * hand-span "box" (a canonical scale position, or one voicing of a chord)
 * instead of seeing every occurrence across the whole neck at once.
 */
const PositionSwitcher: React.FC<PositionSwitcherProps> = ({
  label,
  positions,
  selectedIndex,
  onSelect,
  disabled,
  wholeNeckButtonLabel,
  wholeNeckStatusLabel,
  fretsStatusLabel,
  fretsTitleLabel,
}) => {
  if (positions.length === 0) return null

  const selected = positions.find((p) => p.index === selectedIndex) ?? null

  return (
    <div className="px-3 py-3 bg-gray-800/60 rounded-lg border border-gray-700">
      <div className="flex items-center justify-between mb-3">
        <label className="text-xs font-medium text-gray-400 uppercase tracking-wider">{label}</label>
        <span className="text-[11px] text-gray-500">
          {selected ? fretsStatusLabel(selected.startFret, selected.endFret) : wholeNeckStatusLabel}
        </span>
      </div>
      <div className="flex flex-wrap gap-1.5">
        <button
          onClick={() => onSelect(null)}
          disabled={disabled}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors disabled:opacity-40 disabled:cursor-not-allowed
            ${selectedIndex === null ? 'bg-amber-500 text-gray-900' : 'bg-gray-900 text-gray-300 hover:bg-gray-700'}`}
        >
          {wholeNeckButtonLabel}
        </button>
        {positions.map((pos) => (
          <button
            key={pos.index}
            onClick={() => onSelect(pos.index)}
            disabled={disabled}
            title={fretsTitleLabel(pos.startFret, pos.endFret)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors disabled:opacity-40 disabled:cursor-not-allowed
              ${selectedIndex === pos.index ? 'bg-amber-500 text-gray-900' : 'bg-gray-900 text-gray-300 hover:bg-gray-700'}`}
          >
            {/* The fret range is printed on the button, not only in its tooltip:
                it's the one thing you need to know before choosing a box, and a
                tooltip is invisible on a touchscreen. */}
            <span className="font-bold">{pos.index}</span>
            <span className="ml-1.5 opacity-70 font-mono">
              {pos.startFret}–{pos.endFret}
            </span>
          </button>
        ))}
      </div>
    </div>
  )
}

export default PositionSwitcher
