/**
 * Zustand store — global app state for the Guitar Fretboard Trainer.
 *
 * Stores:
 *  - Current fretboard query (root, type, mode)
 *  - Computed fretboard matrix (updated reactively)
 *  - The selected canonical scale position ("box"), if any — restricts the
 *    matrix to one compact hand-span window instead of the whole neck
 *  - Diatonic chords for a selected key (independent of the fretboard query)
 *  - UI state (volume, loading status)
 *
 * The store is the single source of truth. Components read from it via
 * useAppStore() hook and dispatch actions to change state.
 */

import { create } from 'zustand'
import {
  applyPositionFilter,
  computeFretboard,
  getAllRoots,
  getAvailableChords,
  getAvailableScales,
  getDiatonicChords,
  getOrderedActiveNotes,
  getScalePositions,
  getSelectionLabel,
  getToneNames,
  reduceChordToOneNotePerString,
} from '../engine/FretboardEngine'
import type {
  DiatonicChord,
  DisplayMode,
  FretboardMatrix,
  FretboardQuery,
  InstrumentId,
  KeyQuality,
  NoteName,
  PlaybackNote,
  ScalePosition,
  ScaleType,
  ChordType,
} from '../engine/types'
import { INSTRUMENTS } from '../engine/types'
import type { Language } from '../i18n/language'
import { getInitialLanguage, storeLanguage } from '../i18n/language'
import { getStoredInstrument, storeInstrument } from './instrumentStorage'

interface AppState {
  // ── Instrument (which fretboard/tuning) ─────────────────────────────────────
  instrument: InstrumentId
  tuning: NoteName[]

  // ── Language ────────────────────────────────────────────────────────────────
  language: Language

  // ── Query (what to display) ────────────────────────────────────────────────
  root: string
  type: ScaleType | ChordType
  mode: DisplayMode
  fretCount: number

  // ── Computed (derived, updated on query change) ────────────────────────────
  matrix: FretboardMatrix
  selectionLabel: string
  /** Active notes of the current scale/chord, deduped and sorted ascending — used for playback */
  orderedActiveNotes: PlaybackNote[]
  /** Notes the current scale/chord is built from, root first, e.g. ["F", "A", "C"] */
  toneNames: string[]

  // ── Canonical positions ("boxes" for scales, compact voicings for chords) ───
  scalePositions: ScalePosition[]
  /** 1-based position number, or null for the whole-neck view */
  selectedPositionIndex: number | null
  /**
   * Chord mode only: when false (default), a selected position shows just
   * one fret per string — a single "primary" shape a beginner can place
   * fingers on. When true, reveals every occurrence of the chord's notes
   * within that position, for players who want to explore alternatives.
   */
  chordShowAllNotes: boolean

  // ── Diatonic chords (all 7 chords of a key, independent of the main query) ──
  keyRoot: string
  keyQuality: KeyQuality
  diatonicChords: DiatonicChord[]

  // ── Audio state ────────────────────────────────────────────────────────────
  volume: number
  isAudioLoaded: boolean

  // ── Actions ────────────────────────────────────────────────────────────────
  setRoot: (root: string) => void
  setType: (type: ScaleType | ChordType) => void
  setMode: (mode: DisplayMode) => void
  setFretCount: (count: number) => void
  setVolume: (volume: number) => void
  setAudioLoaded: (loaded: boolean) => void
  setKeyRoot: (root: string) => void
  setKeyQuality: (quality: KeyQuality) => void
  selectDiatonicChord: (chord: DiatonicChord) => void
  setSelectedPosition: (index: number | null) => void
  setChordShowAllNotes: (value: boolean) => void
  setInstrument: (instrument: InstrumentId) => void
  setLanguage: (language: Language) => void

  // ── Derived data helpers (stable references) ───────────────────────────────
  availableRoots: string[]
  availableScales: string[]
  availableChords: string[]
}

/** A little headroom past a position's last fret so it isn't flush against the slider's edge */
const POSITION_FRET_PADDING = 2

/**
 * Sensible default position when landing on a mode fresh (mode switch, a
 * newly picked diatonic chord, an instrument change): chords default to a
 * single compact voicing (Position 1) since showing every occurrence of a
 * chord's notes across the whole neck at once is hard to read as "one
 * shape to play" — scales keep the traditional whole-neck overview.
 */
function defaultPositionForMode(mode: DisplayMode): number | null {
  return mode === 'chord' ? 1 : null
}

/**
 * Recomputes everything derived from (query, selectedPositionIndex):
 * the list of available positions, which one (if any) is actually applied,
 * the resulting matrix/label/playback notes, and — if a position needs more
 * frets than currently shown — a bumped-up fretCount so it's visible.
 *
 * Positions are computed for both scale and chord mode — for a chord this
 * narrows the (otherwise overwhelming) every-occurrence-on-the-neck view down
 * to one compact, hand-span voicing at a time, the same box-shifting logic
 * used for scale positions.
 */
function computeDisplay(
  query: FretboardQuery,
  selectedPositionIndex: number | null,
  tuning: NoteName[],
  chordShowAllNotes: boolean = false,
): {
  fretCount: number
  matrix: FretboardMatrix
  selectionLabel: string
  orderedActiveNotes: PlaybackNote[]
  toneNames: string[]
  scalePositions: ScalePosition[]
} {
  const scalePositions = getScalePositions(query, tuning)
  const selectedPosition = scalePositions.find((p) => p.index === selectedPositionIndex) ?? null

  const baseFretCount = query.fretCount ?? 15
  const fretCount = selectedPosition
    ? Math.max(baseFretCount, selectedPosition.endFret + POSITION_FRET_PADDING)
    : baseFretCount

  const rawMatrix = computeFretboard({ ...query, fretCount }, tuning)
  let matrix = applyPositionFilter(rawMatrix, selectedPosition)
  if (query.mode === 'chord' && selectedPosition && !chordShowAllNotes) {
    matrix = reduceChordToOneNotePerString(matrix)
  }

  return {
    fretCount,
    matrix,
    selectionLabel: getSelectionLabel(query),
    orderedActiveNotes: getOrderedActiveNotes(matrix),
    toneNames: getToneNames(query),
    scalePositions,
  }
}

const initialQuery: FretboardQuery = {
  root: 'E',
  type: 'minor pentatonic',
  mode: 'scale',
  fretCount: 15,
}

const initialInstrument: InstrumentId = getStoredInstrument() ?? 'guitar'
const initialInstrumentConfig = INSTRUMENTS[initialInstrument]
const initialQueryForInstrument: FretboardQuery = {
  ...initialQuery,
  fretCount: initialInstrumentConfig.defaultFretCount,
}

export const useAppStore = create<AppState>((set) => ({
  // ── Initial state ──────────────────────────────────────────────────────────
  instrument: initialInstrument,
  tuning: initialInstrumentConfig.tuning,

  language: getInitialLanguage(),

  root: initialQueryForInstrument.root,
  type: initialQueryForInstrument.type,
  mode: initialQueryForInstrument.mode,

  selectedPositionIndex: defaultPositionForMode(initialQueryForInstrument.mode),
  chordShowAllNotes: false,
  ...computeDisplay(
    initialQueryForInstrument,
    defaultPositionForMode(initialQueryForInstrument.mode),
    initialInstrumentConfig.tuning,
  ),

  keyRoot: initialQueryForInstrument.root,
  keyQuality: 'minor',
  diatonicChords: getDiatonicChords(initialQueryForInstrument.root, 'minor'),

  volume: 0.8,
  isAudioLoaded: false,

  availableRoots: getAllRoots(),
  availableScales: getAvailableScales(),
  availableChords: getAvailableChords(),

  // ── Actions ────────────────────────────────────────────────────────────────

  setRoot: (root) =>
    set((state) => {
      const query: FretboardQuery = {
        root,
        type: state.type,
        mode: state.mode,
        fretCount: state.fretCount,
      }
      return {
        root,
        ...computeDisplay(query, state.selectedPositionIndex, state.tuning, state.chordShowAllNotes),
      }
    }),

  setType: (type) =>
    set((state) => {
      const query: FretboardQuery = {
        root: state.root,
        type,
        mode: state.mode,
        fretCount: state.fretCount,
      }
      return {
        type,
        ...computeDisplay(query, state.selectedPositionIndex, state.tuning, state.chordShowAllNotes),
      }
    }),

  setMode: (mode) =>
    set((state) => {
      // When switching mode, set a sensible default type if current is invalid
      const currentType = state.type
      const scales = getAvailableScales()
      const chords = getAvailableChords()

      let newType: ScaleType | ChordType = currentType
      if (mode === 'scale' && !scales.includes(currentType as string)) {
        newType = 'major' as ScaleType
      } else if (mode === 'chord' && !chords.includes(currentType as string)) {
        newType = 'major' as ChordType
      }

      const query: FretboardQuery = {
        root: state.root,
        type: newType,
        mode,
        fretCount: state.fretCount,
      }
      // Start fresh with the mode's default position whenever mode changes:
      // whole-neck overview for scales, one compact voicing for chords.
      const defaultPosition = defaultPositionForMode(mode)
      return {
        mode,
        type: newType,
        selectedPositionIndex: defaultPosition,
        ...computeDisplay(query, defaultPosition, state.tuning, state.chordShowAllNotes),
      }
    }),

  setFretCount: (fretCount) =>
    set((state) => {
      const query: FretboardQuery = {
        root: state.root,
        type: state.type,
        mode: state.mode,
        fretCount,
      }
      return computeDisplay(query, state.selectedPositionIndex, state.tuning, state.chordShowAllNotes)
    }),

  setVolume: (volume) => set({ volume }),

  setAudioLoaded: (isAudioLoaded) => set({ isAudioLoaded }),

  setKeyRoot: (keyRoot) =>
    set((state) => ({
      keyRoot,
      diatonicChords: getDiatonicChords(keyRoot, state.keyQuality),
    })),

  setKeyQuality: (keyQuality) =>
    set((state) => ({
      keyQuality,
      diatonicChords: getDiatonicChords(state.keyRoot, keyQuality),
    })),

  // Displays one diatonic chord on the fretboard without touching the
  // selected key, so the user can click through all 7 chords in sequence.
  // Defaults to Position 1 — a single compact voicing — rather than every
  // occurrence of the chord across the whole neck, so consecutive chords in
  // the list are easy to tell apart at a glance.
  selectDiatonicChord: (chord) =>
    set((state) => {
      const query: FretboardQuery = {
        root: chord.root,
        type: chord.chordType,
        mode: 'chord',
        fretCount: state.fretCount,
      }
      return {
        root: chord.root,
        type: chord.chordType,
        mode: 'chord',
        selectedPositionIndex: 1,
        ...computeDisplay(query, 1, state.tuning, state.chordShowAllNotes),
      }
    }),

  setSelectedPosition: (selectedPositionIndex) =>
    set((state) => {
      const query: FretboardQuery = {
        root: state.root,
        type: state.type,
        mode: state.mode,
        fretCount: state.fretCount,
      }
      return {
        selectedPositionIndex,
        ...computeDisplay(query, selectedPositionIndex, state.tuning, state.chordShowAllNotes),
      }
    }),

  setChordShowAllNotes: (chordShowAllNotes) =>
    set((state) => {
      const query: FretboardQuery = {
        root: state.root,
        type: state.type,
        mode: state.mode,
        fretCount: state.fretCount,
      }
      return {
        chordShowAllNotes,
        ...computeDisplay(query, state.selectedPositionIndex, state.tuning, chordShowAllNotes),
      }
    }),

  // Switching instrument changes the tuning (and string count) under the
  // current query. Fret count resets to the new instrument's sensible
  // default and the position resets to the mode's default, since positions
  // are computed per-tuning and don't carry over between instruments.
  setInstrument: (instrument) =>
    set((state) => {
      storeInstrument(instrument)
      const config = INSTRUMENTS[instrument]
      const query: FretboardQuery = {
        root: state.root,
        type: state.type,
        mode: state.mode,
        fretCount: config.defaultFretCount,
      }
      const defaultPosition = defaultPositionForMode(state.mode)
      return {
        instrument,
        tuning: config.tuning,
        selectedPositionIndex: defaultPosition,
        ...computeDisplay(query, defaultPosition, config.tuning, state.chordShowAllNotes),
      }
    }),

  setLanguage: (language) => {
    storeLanguage(language)
    set({ language })
  },
}))
