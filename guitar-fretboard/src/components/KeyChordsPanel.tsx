import React from 'react'
import { useAppStore } from '../store/useAppStore'
import { KEY_QUALITY_LABELS, translateType } from '../i18n/labels'
import { TRANSLATIONS } from '../i18n/strings'
import type { KeyQuality } from '../engine/types'
import RootPicker from './RootPicker'

/**
 * KeyChordsPanel — "chords of a key": pick a key (root + major/minor) and
 * see all 7 diatonic chords that naturally occur in it. Clicking one shows
 * it on the shared fretboard below, one compact voicing at a time.
 *
 * Deliberately kept separate from the direct "pick a root + a chord type"
 * picker on the main Chords screen — it answers a different question ("what
 * chords go together in this key?") and mixing the two into one panel is
 * what made the old control panel confusing.
 */
interface KeyChordsPanelProps {
  disabled?: boolean
}

const KeyChordsPanel: React.FC<KeyChordsPanelProps> = ({ disabled }) => {
  const {
    availableRoots, keyRoot, keyQuality, diatonicChords,
    setKeyRoot, setKeyQuality, selectDiatonicChord,
    root, type, mode, language,
  } = useAppStore()

  const t = TRANSLATIONS[language].chordsScreen
  const keyQualityLabels = KEY_QUALITY_LABELS[language]

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-4 items-end">
        <RootPicker label={t.keyRootLabel} roots={availableRoots} value={keyRoot} onChange={setKeyRoot} size="sm" disabled={disabled} />
        <div>
          <label className="block text-xs font-medium text-gray-400 uppercase tracking-wider mb-2">
            {t.keyQualityLabel}
          </label>
          <div className="flex rounded-lg overflow-hidden border border-gray-600">
            {(['major', 'minor'] as KeyQuality[]).map((q) => (
              <button
                key={q}
                onClick={() => setKeyQuality(q)}
                disabled={disabled}
                className={`px-3 py-1.5 text-xs font-medium transition-colors disabled:opacity-40 disabled:cursor-not-allowed
                  ${keyQuality === q
                    ? 'bg-sky-600 text-white'
                    : 'bg-gray-800 text-gray-400 hover:bg-gray-700 hover:text-white'
                  }`}
              >
                {keyQualityLabels[q]}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div>
        <p className="text-xs text-gray-500 mb-2">{t.keyChordsHint}</p>
        <div className="grid grid-cols-4 sm:grid-cols-7 gap-1.5">
          {diatonicChords.map((chord) => {
            const isSelected = mode === 'chord' && root === chord.root && type === chord.chordType
            return (
              <button
                key={chord.degree}
                onClick={() => selectDiatonicChord(chord)}
                disabled={disabled}
                title={`${chord.root} ${translateType(chord.chordType, 'chord', language)}`}
                className={`flex flex-col items-center py-3 rounded-xl transition-colors disabled:opacity-40 disabled:cursor-not-allowed
                  ${isSelected
                    ? 'bg-amber-500 text-gray-900'
                    : 'bg-gray-800 text-gray-200 hover:bg-gray-700'
                  }`}
              >
                <span className="text-sm font-bold">{chord.romanNumeral}</span>
                <span className="text-[11px] opacity-80">{chord.root}</span>
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}

export default KeyChordsPanel
