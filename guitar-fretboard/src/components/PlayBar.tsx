import React from 'react'

interface PlayBarProps {
  label: string
  /** e.g. "Ноты: F, A, C" — spells out what the label's chord/scale is built from */
  notesLabel?: string
  onPlay: () => void
  isPlaying: boolean
  disabled: boolean
  playLabel: string
  playingLabel: string
}

/** PlayBar — shows what's currently on the neck in big text, plus the "▶ Play" button. */
const PlayBar: React.FC<PlayBarProps> = ({ label, notesLabel, onPlay, isPlaying, disabled, playLabel, playingLabel }) => (
  <div className="px-4 py-3 bg-gray-800 rounded-xl border border-gray-700 flex items-center justify-between gap-3">
    <div className="min-w-0">
      <p className="text-lg font-semibold text-white truncate">{label}</p>
      {notesLabel && <p className="text-xs text-gray-400 truncate mt-0.5">{notesLabel}</p>}
    </div>
    <button
      onClick={onPlay}
      disabled={disabled}
      className="flex-shrink-0 flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold
        bg-sky-600 text-white hover:bg-sky-500 transition-colors
        disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-sky-600"
    >
      {isPlaying ? playingLabel : playLabel}
    </button>
  </div>
)

export default PlayBar
