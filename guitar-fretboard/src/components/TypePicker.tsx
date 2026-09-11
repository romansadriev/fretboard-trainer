import React from 'react'

interface TypePickerProps {
  label: string
  options: string[]
  value: string
  onChange: (value: string) => void
  translate: (value: string) => string
  disabled?: boolean
}

/**
 * TypePicker — a wrapping grid of big labeled buttons for choosing a scale
 * or chord type (e.g. "Мажор", "Минор", "Блюз"). Replaces the old <select>
 * dropdown so the current choice and all alternatives are visible at once.
 */
const TypePicker: React.FC<TypePickerProps> = ({ label, options, value, onChange, translate, disabled }) => {
  return (
    <div>
      <label className="block text-xs font-medium text-gray-400 uppercase tracking-wider mb-2">
        {label}
      </label>
      <div className="flex flex-wrap gap-1.5">
        {options.map((opt) => (
          <button
            key={opt}
            onClick={() => onChange(opt)}
            disabled={disabled}
            className={`px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors disabled:opacity-40 disabled:cursor-not-allowed
              ${value === opt
                ? 'bg-sky-600 text-white'
                : 'bg-gray-800 text-gray-200 hover:bg-gray-700'
              }`}
          >
            {translate(opt)}
          </button>
        ))}
      </div>
    </div>
  )
}

export default TypePicker
