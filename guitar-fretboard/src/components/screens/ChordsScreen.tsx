import React, { useState } from 'react'
import { useAppStore } from '../../store/useAppStore'
import { translateType } from '../../i18n/labels'
import { TRANSLATIONS } from '../../i18n/strings'
import { formatSelectionLabel } from '../../i18n/selectionLabel'
import RootPicker from '../RootPicker'
import TypePicker from '../TypePicker'
import PositionSwitcher from '../PositionSwitcher'
import PlayBar from '../PlayBar'
import KeyChordsPanel from '../KeyChordsPanel'
import type { ChordType } from '../../engine/types'

interface ChordsScreenProps {
  onPlayScale: () => void
  isPlayingScale: boolean
}

type ChordSubTab = 'single' | 'byKey'

/**
 * ChordsScreen — everything for looking at chords, one at a time.
 *
 * Two sub-tabs answer two different questions a guitarist actually asks:
 *  - "Один аккорд": pick any note + chord type directly (e.g. "give me E7")
 *  - "Аккорды тональности": pick a key and see the 7 chords that belong to it
 * Keeping them apart (instead of one panel with both) is the whole fix for
 * the "caша" the old single-panel UI produced.
 */
const ChordsScreen: React.FC<ChordsScreenProps> = ({ onPlayScale, isPlayingScale }) => {
  const {
    root, type, availableRoots, availableChords, setRoot, setType,
    scalePositions, selectedPositionIndex, setSelectedPosition,
    chordShowAllNotes, setChordShowAllNotes,
    toneNames, isAudioLoaded, language,
  } = useAppStore()

  const [subTab, setSubTab] = useState<ChordSubTab>('single')
  const t = TRANSLATIONS[language].chordsScreen
  const common = TRANSLATIONS[language].controlPanel
  const selectedPosition = scalePositions.find((p) => p.index === selectedPositionIndex) ?? null
  const chordLabel = formatSelectionLabel(common, common.modeChord, root, type, 'chord', language, selectedPosition)

  return (
    <div className="bg-gray-900 border border-gray-700 rounded-2xl p-5 shadow-xl space-y-4">
      {/* ── Sub-tabs ── */}
      <div className="flex rounded-lg overflow-hidden border border-gray-600 w-fit">
        {([
          { id: 'single' as const, label: t.tabSingle },
          { id: 'byKey' as const, label: t.tabByKey },
        ]).map((tab) => (
          <button
            key={tab.id}
            onClick={() => setSubTab(tab.id)}
            className={`px-4 py-2 text-sm font-semibold transition-colors
              ${subTab === tab.id
                ? 'bg-sky-600 text-white'
                : 'bg-gray-800 text-gray-400 hover:bg-gray-700 hover:text-white'
              }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {subTab === 'single' ? (
        <div className="space-y-4">
          <RootPicker label={t.rootLabel} roots={availableRoots} value={root} onChange={setRoot} disabled={isPlayingScale} />
          <TypePicker
            label={t.chordTypeLabel}
            options={availableChords}
            value={type}
            onChange={(v) => setType(v as ChordType)}
            translate={(v) => translateType(v, 'chord', language)}
            disabled={isPlayingScale}
          />
        </div>
      ) : (
        <KeyChordsPanel disabled={isPlayingScale} />
      )}

      <PositionSwitcher
        label={common.positionLabel}
        positions={scalePositions}
        selectedIndex={selectedPositionIndex}
        onSelect={setSelectedPosition}
        disabled={isPlayingScale}
        wholeNeckButtonLabel={common.positionWholeNeckButton}
        wholeNeckStatusLabel={common.positionWholeNeckStatus}
        fretsStatusLabel={common.positionFretsStatus}
        fretsTitleLabel={common.positionFretsTitle}
      />

      {selectedPosition && (
        <label className="flex items-center gap-2 text-sm text-gray-300 w-fit cursor-pointer select-none">
          <input
            type="checkbox"
            checked={chordShowAllNotes}
            onChange={(e) => setChordShowAllNotes(e.target.checked)}
            disabled={isPlayingScale}
            className="w-4 h-4 accent-sky-500 disabled:opacity-40"
          />
          {t.showAllNotesLabel}
        </label>
      )}

      <PlayBar
        label={chordLabel}
        notesLabel={common.notesLabel(toneNames)}
        onPlay={onPlayScale}
        isPlaying={isPlayingScale}
        disabled={isPlayingScale || !isAudioLoaded}
        playLabel={common.play}
        playingLabel={common.playing}
      />
    </div>
  )
}

export default ChordsScreen
