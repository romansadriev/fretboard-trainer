import React from 'react'

interface RootPickerProps {
  label: string
  roots: string[]
  value: string
  onChange: (root: string) => void
  disabled?: boolean
  /** 'lg' for the main screen pickers, 'sm' for secondary/nested pickers */
  size?: 'lg' | 'sm'
}

/**
 * RootPicker — a grid of big note-name buttons (C, C#, D, ...).
 *
 * Used as the primary "which note" control on both the Chords and Scales
 * screens, and in a smaller variant for the key selector inside the
 * key-chords panel.
 */
const RootPicker: React.FC<RootPickerProps> = ({ label, roots, value, onChange, disabled, size = 'lg' }) => {
  const sizeClasses =
    size === 'lg'
      ? 'py-3 text-base font-bold rounded-xl'
      : 'py-1.5 text-xs font-bold rounded-lg'

  return (
    <div>
      <label className="block text-xs font-medium text-gray-400 uppercase tracking-wider mb-2">
        {label}
      </label>
      <div className={`grid gap-1.5 ${size === 'lg' ? 'grid-cols-4 sm:grid-cols-6' : 'grid-cols-6'}`}>
        {roots.map((r) => (
          <button
            key={r}
            onClick={() => onChange(r)}
            disabled={disabled}
            className={`${sizeClasses} transition-colors disabled:opacity-40 disabled:cursor-not-allowed
              ${value === r
                ? 'bg-amber-500 text-gray-900'
                : 'bg-gray-800 text-gray-200 hover:bg-gray-700'
              }`}
          >
            {r}
          </button>
        ))}
      </div>
    </div>
  )
}

export default RootPicker
