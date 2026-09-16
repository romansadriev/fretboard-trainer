import React, { useCallback, useEffect, useState } from 'react'
import Fretboard from './components/Fretboard'
import ChordsScreen from './components/screens/ChordsScreen'
import ScalesScreen from './components/screens/ScalesScreen'
import InstrumentSwitch from './components/InstrumentSwitch'
import SettingsPopover from './components/SettingsPopover'
import HelpModal from './components/HelpModal'
import LanguagePicker from './components/LanguagePicker'
import { useAppStore } from './store/useAppStore'
import { audioPlayer } from './audio/AudioPlayer'
import type { PlaybackNote } from './engine/types'
import type { Language } from './i18n/language'
import { getStoredLanguage } from './i18n/language'
import { INSTRUMENT_LABELS } from './i18n/labels'
import { TRANSLATIONS } from './i18n/strings'

const HELP_SEEN_KEY = 'gft_help_seen_v1'

/**
 * App — root component of the Fretboard Trainer.
 *
 * Responsibilities:
 *  - Bootstraps the AudioPlayer (preloads samples)
 *  - Provides the playNote/playScale callbacks
 *  - Tracks which exact note is sounding during playback so the fretboard
 *    can highlight it in sync with the audio (first-time users otherwise
 *    have no way to tell which dot corresponds to which sound)
 *  - Connects the store volume to the AudioPlayer
 *  - Offers a one-time language picker on first launch, plus a persistent
 *    RU/EN toggle in the header
 *  - Lays out the two main sections: ControlPanel + Fretboard
 */
const App: React.FC = () => {
  const {
    matrix, fretCount, volume, orderedActiveNotes, setAudioLoaded, isAudioLoaded,
    instrument, language, setLanguage, mode, setMode, chordShapes, selectedShapeIndex,
  } = useAppStore()
  const [isPlayingScale, setIsPlayingScale] = useState(false)
  const [playingNote, setPlayingNote] = useState<PlaybackNote | null>(null)
  const [isHelpOpen, setIsHelpOpen] = useState(false)
  const [showLanguagePicker, setShowLanguagePicker] = useState(() => getStoredLanguage() === null)

  const t = TRANSLATIONS[language]
  const instrumentName = INSTRUMENT_LABELS[language][instrument]

  // ── Audio bootstrap ────────────────────────────────────────────────────────
  useEffect(() => {
    // Preload samples in the background. The first user click will also
    // ensure the AudioContext is created (browser autoplay policy).
    audioPlayer.preload().then(() => {
      setAudioLoaded(true)
    })
  }, [setAudioLoaded])

  // Sync volume slider → AudioPlayer master gain
  useEffect(() => {
    audioPlayer.setVolume(volume)
  }, [volume])

  // Keep the browser tab title in sync with language/instrument
  useEffect(() => {
    document.title = `${t.appTitle} — ${instrumentName}`
    document.documentElement.lang = language
  }, [t.appTitle, instrumentName, language])

  // Open the help guide automatically on a user's very first visit, so a
  // beginner sees the instructions without having to discover the button.
  // Deferred until the (one-time) language picker has been dismissed so the
  // two modals never stack.
  useEffect(() => {
    if (showLanguagePicker) return
    try {
      if (!localStorage.getItem(HELP_SEEN_KEY)) {
        setIsHelpOpen(true)
        localStorage.setItem(HELP_SEEN_KEY, '1')
      }
    } catch {
      // localStorage unavailable — just skip the auto-open, not critical
    }
  }, [showLanguagePicker])

  const handleChooseLanguage = useCallback(
    (lang: Language) => {
      setLanguage(lang)
      setShowLanguagePicker(false)
    },
    [setLanguage],
  )

  // ── Play callbacks ─────────────────────────────────────────────────────────
  const handlePlayNote = useCallback((noteName: string) => {
    audioPlayer.playNote(noteName)
  }, [])

  const handlePlayScale = useCallback(() => {
    if (isPlayingScale || orderedActiveNotes.length === 0) return
    setIsPlayingScale(true)
    const noteNames = orderedActiveNotes.map((n) => n.noteName)
    audioPlayer
      .playSequence(noteNames, 260, (index) => {
        setPlayingNote(orderedActiveNotes[index] ?? null)
      })
      .then(() => {
        setIsPlayingScale(false)
        setPlayingNote(null)
      })
  }, [isPlayingScale, orderedActiveNotes])

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-gray-950 text-white flex flex-col">
      {/* Top bar */}
      <header className="border-b border-gray-800 px-6 py-3 flex flex-wrap items-center gap-3">
        <span className="text-2xl">🎸</span>
        <h1 className="text-xl font-bold tracking-tight">
          {t.appTitle} <span className="text-gray-500 font-normal">— {instrumentName}</span>
        </h1>

        <InstrumentSwitch disabled={isPlayingScale} />

        <div className="ml-auto flex items-center gap-2">
          <div className="flex items-center gap-1.5 mr-1">
            <div className={`w-2 h-2 rounded-full ${isAudioLoaded ? 'bg-green-400' : 'bg-yellow-400 animate-pulse'}`} />
            <span className="text-xs text-gray-500 hidden sm:inline">
              {isAudioLoaded ? t.controlPanel.audioReady : t.controlPanel.audioLoading}
            </span>
          </div>
          <div className="flex rounded-lg overflow-hidden border border-gray-700 text-xs font-semibold">
            {(['ru', 'en'] as Language[]).map((lang) => (
              <button
                key={lang}
                onClick={() => setLanguage(lang)}
                className={`px-2.5 py-1.5 transition-colors ${
                  language === lang
                    ? 'bg-sky-600 text-white'
                    : 'bg-gray-800 text-gray-400 hover:bg-gray-700 hover:text-white'
                }`}
              >
                {lang.toUpperCase()}
              </button>
            ))}
          </div>
          <button
            onClick={() => setIsHelpOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium
              bg-gray-800 text-gray-300 hover:bg-gray-700 hover:text-white transition-colors border border-gray-700"
          >
            {t.helpButton}
          </button>
          <SettingsPopover />
        </div>
      </header>

      {/* Main content */}
      <main className="flex-1 flex flex-col gap-6 p-6 max-w-screen-2xl mx-auto w-full">
        {/* Primary navigation: Chords vs Scales */}
        <div className="flex rounded-xl overflow-hidden border border-gray-700 w-fit mx-auto sm:mx-0 text-sm font-bold">
          {([
            { id: 'chord' as const, label: t.nav.chords },
            { id: 'scale' as const, label: t.nav.scales },
          ]).map((tab) => (
            <button
              key={tab.id}
              onClick={() => setMode(tab.id)}
              disabled={isPlayingScale}
              className={`px-6 py-2.5 transition-colors disabled:opacity-40 disabled:cursor-not-allowed
                ${mode === tab.id
                  ? 'bg-sky-600 text-white'
                  : 'bg-gray-800 text-gray-400 hover:bg-gray-700 hover:text-white'
                }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {mode === 'chord' ? (
          <ChordsScreen onPlayScale={handlePlayScale} isPlayingScale={isPlayingScale} />
        ) : (
          <ScalesScreen onPlayScale={handlePlayScale} isPlayingScale={isPlayingScale} />
        )}

        {/* Fretboard */}
        <section className="flex-1">
          <Fretboard
            matrix={matrix}
            fretCount={fretCount}
            onPlayNote={handlePlayNote}
            playingNote={playingNote}
            language={language}
            showFingeringLegend={
              mode === 'chord' && selectedShapeIndex !== null && chordShapes.length > 0
            }
          />
        </section>
      </main>

      <HelpModal open={isHelpOpen} onClose={() => setIsHelpOpen(false)} language={language} />
      <LanguagePicker open={showLanguagePicker} language={language} onChoose={handleChooseLanguage} />
    </div>
  )
}

export default App
