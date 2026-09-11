import React, { useEffect, useRef, useState } from 'react'
import { useAppStore } from '../store/useAppStore'
import { TRANSLATIONS } from '../i18n/strings'
import { INSTRUMENTS } from '../engine/types'

/**
 * SettingsPopover — tucks the rarely-changed controls (volume, number of
 * frets shown) behind a gear icon in the header, so they don't compete for
 * attention with the note/type choices that matter on every visit.
 */
const SettingsPopover: React.FC = () => {
  const { volume, setVolume, fretCount, setFretCount, selectedPositionIndex, instrument, language } =
    useAppStore()
  const maxFretCount = INSTRUMENTS[instrument].maxFretCount
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const t = TRANSLATIONS[language].settings

  useEffect(() => {
    if (!open) return
    const onClickOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onClickOutside)
    return () => document.removeEventListener('mousedown', onClickOutside)
  }, [open])

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        aria-label={t.title}
        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium
          bg-gray-800 text-gray-300 hover:bg-gray-700 hover:text-white transition-colors border border-gray-700"
      >
        ⚙️
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-2 w-64 bg-gray-900 border border-gray-700 rounded-xl shadow-2xl p-4 z-40 space-y-4">
          <div>
            <label className="flex justify-between text-xs font-medium text-gray-400 uppercase tracking-wider mb-2">
              <span>{t.volumeLabel}</span>
              <span className="text-gray-300 normal-case">{Math.round(volume * 100)}%</span>
            </label>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={volume}
              onChange={(e) => setVolume(parseFloat(e.target.value))}
              className="w-full accent-sky-500"
            />
          </div>

          <div>
            <label className="flex justify-between text-xs font-medium text-gray-400 uppercase tracking-wider mb-2">
              <span>{t.fretsLabel}{selectedPositionIndex !== null ? t.fretsPositionSuffix : ''}</span>
              <span className="text-gray-300 normal-case">{fretCount}</span>
            </label>
            <input
              type="range"
              min={7}
              max={maxFretCount}
              step={1}
              value={fretCount}
              onChange={(e) => setFretCount(parseInt(e.target.value, 10))}
              disabled={selectedPositionIndex !== null}
              className="w-full accent-sky-500 disabled:opacity-40 disabled:cursor-not-allowed"
            />
          </div>
        </div>
      )}
    </div>
  )
}

export default SettingsPopover
