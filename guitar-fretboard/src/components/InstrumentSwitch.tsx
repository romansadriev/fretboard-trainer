import React from 'react'
import { useAppStore } from '../store/useAppStore'
import { INSTRUMENT_LABELS } from '../i18n/labels'
import { INSTRUMENT_ORDER } from '../engine/types'

interface InstrumentSwitchProps {
  disabled?: boolean
}

/** InstrumentSwitch — Guitar / Bass / Ukulele toggle, shown in the header so it applies to every screen. */
const InstrumentSwitch: React.FC<InstrumentSwitchProps> = ({ disabled }) => {
  const { instrument, setInstrument, language } = useAppStore()
  const instrumentLabels = INSTRUMENT_LABELS[language]

  return (
    <div className="flex rounded-lg overflow-hidden border border-gray-700 text-xs font-semibold">
      {INSTRUMENT_ORDER.map((id) => (
        <button
          key={id}
          onClick={() => setInstrument(id)}
          disabled={disabled}
          className={`px-2.5 py-1.5 transition-colors disabled:opacity-40 disabled:cursor-not-allowed
            ${instrument === id
              ? 'bg-sky-600 text-white'
              : 'bg-gray-800 text-gray-400 hover:bg-gray-700 hover:text-white'
            }`}
        >
          {instrumentLabels[id]}
        </button>
      ))}
    </div>
  )
}

export default InstrumentSwitch
