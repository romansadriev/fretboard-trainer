import React from 'react'
import { useAppStore } from '../../store/useAppStore'
import { translateType } from '../../i18n/labels'
import { TRANSLATIONS } from '../../i18n/strings'
import { formatSelectionLabel } from '../../i18n/selectionLabel'
import RootPicker from '../RootPicker'
import TypePicker from '../TypePicker'
import PositionSwitcher from '../PositionSwitcher'
import PlayBar from '../PlayBar'
import type { ScaleType } from '../../engine/types'

interface ScalesScreenProps {
  onPlayScale: () => void
  isPlayingScale: boolean
}

/**
 * ScalesScreen — pick a root and a scale, optionally narrow it down to one
 * canonical "box" position instead of the whole neck. No chord-only concepts
 * (chord voicings, keys) show up here — those live on the Chords screen.
 */
const ScalesScreen: React.FC<ScalesScreenProps> = ({ onPlayScale, isPlayingScale }) => {
  const {
    root, type, availableRoots, availableScales, setRoot, setType,
    scalePositions, selectedPositionIndex, setSelectedPosition,
    toneNames, isAudioLoaded, language,
  } = useAppStore()

  const t = TRANSLATIONS[language].scalesScreen
  const common = TRANSLATIONS[language].controlPanel
  const selectedPosition = scalePositions.find((p) => p.index === selectedPositionIndex) ?? null
  const scaleLabel = formatSelectionLabel(common, common.modeScale, root, type, 'scale', language, selectedPosition)

  return (
    <div className="bg-gray-900 border border-gray-700 rounded-2xl p-5 shadow-xl space-y-4">
      <RootPicker label={t.rootLabel} roots={availableRoots} value={root} onChange={setRoot} disabled={isPlayingScale} />
      <TypePicker
        label={t.scaleTypeLabel}
        options={availableScales}
        value={type}
        onChange={(v) => setType(v as ScaleType)}
        translate={(v) => translateType(v, 'scale', language)}
        disabled={isPlayingScale}
      />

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

      <PlayBar
        label={scaleLabel}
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

export default ScalesScreen
