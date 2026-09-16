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
  applyChordShape,
  applyPositionFilter,
  computeFretboard,
  getAllRoots,
  getAvailableChords,
  getAvailableScales,
  getChordShapes,
  getDiatonicChords,
  getOrderedActiveNotes,
  getScalePositions,
  getSelectionLabel,
  getToneNames,
} from '../engine/FretboardEngine'
import type {
  ChordShape,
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
  /** True when the fret count is dictated by the chosen box/fingering, not by the slider */
  fretCountAuto: boolean
  selectionLabel: string
  /** Active notes of the current scale/chord, deduped and sorted ascending — used for playback */
  orderedActiveNotes: PlaybackNote[]
  /** Notes the current scale/chord is built from, root first, e.g. ["F", "A", "C"] */
  toneNames: string[]

  // ── Canonical scale positions ("boxes") ─────────────────────────────────────
  scalePositions: ScalePosition[]
  /** 1-based position number, or null for the whole-neck view */
  selectedPositionIndex: number | null

  // ── Real chord fingerings (chord mode) ─────────────────────────────────────
  /** Playable grips for the current chord, easiest first. Empty for bass. */
  chordShapes: ChordShape[]
  /** Index into chordShapes, or null to show the chord's notes across the neck */
  selectedShapeIndex: number | null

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
  setSelectedShape: (index: number | null) => void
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
 * Shortest neck worth drawing for a single chord fingering. A grip occupies
 * three or four frets; stretching the picture out to the slider's fifteen
 * left an open chord as three dots squeezed against the nut with two thirds
 * of the neck blank. The nut always stays in view, so the player can still
 * see how far up the shape sits.
 */
const CHORD_MIN_FRETS = 5


interface DisplayInput {
  query: FretboardQuery
  tuning: NoteName[]
  instrument: InstrumentId
  /** Scale mode: which box is applied, or null for the whole neck */
  selectedPositionIndex: number | null
  /** Chord mode: which fingering is shown, or null for "all notes on the neck" */
  selectedShapeIndex: number | null
}

interface DisplayResult {
  fretCount: number
  fretCountAuto: boolean
  matrix: FretboardMatrix
  selectionLabel: string
  orderedActiveNotes: PlaybackNote[]
  toneNames: string[]
  scalePositions: ScalePosition[]
  chordShapes: ChordShape[]
}

/**
 * Recomputes everything the fretboard shows for the current selection.
 *
 * The two modes work differently on purpose:
 *  - Chord mode shows ONE real fingering at a time (from the curated shape
 *    tables), with unplayed strings muted — what a chord book prints.
 *    Picking null instead shows every place the chord's notes occur, which
 *    is a theory view, not something to grab with a hand.
 *  - Scale mode keeps the traditional box positions, where "every scale note
 *    inside this fret window" is exactly right.
 */
function computeDisplay(input: DisplayInput): DisplayResult {
  const { query, tuning, instrument, selectedPositionIndex, selectedShapeIndex } = input
  // Never draw more frets than the instrument has — past that the notes have
  // no samples and the neck stops being a real one.
  const maxFretCount = INSTRUMENTS[instrument].maxFretCount
  const baseFretCount = Math.min(query.fretCount ?? 15, maxFretCount)
  const selectionLabel = getSelectionLabel(query)
  const toneNames = getToneNames(query)

  if (query.mode === 'chord') {
    const chordShapes = getChordShapes(query.root, query.type as ChordType, instrument)
    const shape = selectedShapeIndex === null ? null : chordShapes[selectedShapeIndex] ?? null

    const highestFret = shape
      ? Math.max(...shape.frets.filter((f): f is number => f !== null))
      : 0
    const fretCount = shape
      ? Math.min(maxFretCount, Math.max(CHORD_MIN_FRETS, highestFret + POSITION_FRET_PADDING))
      : baseFretCount

    const rawMatrix = computeFretboard({ ...query, fretCount }, tuning)
    const matrix = shape ? applyChordShape(rawMatrix, shape) : rawMatrix

    return {
      fretCount,
      fretCountAuto: shape !== null,
      matrix,
      selectionLabel,
      orderedActiveNotes: getOrderedActiveNotes(matrix),
      toneNames,
      scalePositions: [],
      chordShapes,
    }
  }

  // Boxes are bounded by the neck the player actually has in front of them.
  const scalePositions = getScalePositions(query, tuning, maxFretCount)
  const selectedPosition = scalePositions.find((p) => p.index === selectedPositionIndex) ?? null

  const fretCount = selectedPosition
    ? Math.min(maxFretCount, Math.max(baseFretCount, selectedPosition.endFret + POSITION_FRET_PADDING))
    : baseFretCount

  const rawMatrix = computeFretboard({ ...query, fretCount }, tuning)
  const matrix = applyPositionFilter(rawMatrix, selectedPosition)

  return {
    fretCount,
    fretCountAuto: selectedPosition !== null,
    matrix,
    selectionLabel,
    orderedActiveNotes: getOrderedActiveNotes(matrix),
    toneNames,
    scalePositions,
    chordShapes: [],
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

/**
 * Recomputes the display for the current state with a few fields overridden.
 * Every action funnels through here, so the fretboard can never drift out of
 * sync with the selection that produced it.
 */
function refresh(
  state: AppState,
  overrides: Partial<
    Pick<
      AppState,
      | 'root'
      | 'type'
      | 'mode'
      | 'fretCount'
      | 'tuning'
      | 'instrument'
      | 'selectedPositionIndex'
      | 'selectedShapeIndex'
    >
  > = {},
): DisplayResult {
  const next = { ...state, ...overrides }
  return computeDisplay({
    query: { root: next.root, type: next.type, mode: next.mode, fretCount: next.fretCount },
    tuning: next.tuning,
    instrument: next.instrument,
    selectedPositionIndex: next.selectedPositionIndex,
    selectedShapeIndex: next.selectedShapeIndex,
  })
}

export const useAppStore = create<AppState>((set) => ({
  // ── Initial state ──────────────────────────────────────────────────────────
  instrument: initialInstrument,
  tuning: initialInstrumentConfig.tuning,

  language: getInitialLanguage(),

  root: initialQueryForInstrument.root,
  type: initialQueryForInstrument.type,
  mode: initialQueryForInstrument.mode,

  selectedPositionIndex: null,
  selectedShapeIndex: 0,
  ...computeDisplay({
    query: initialQueryForInstrument,
    tuning: initialInstrumentConfig.tuning,
    instrument: initialInstrument,
    selectedPositionIndex: null,
    selectedShapeIndex: 0,
  }),

  keyRoot: initialQueryForInstrument.root,
  keyQuality: 'minor',
  diatonicChords: getDiatonicChords(initialQueryForInstrument.root, 'minor'),

  volume: 0.8,
  isAudioLoaded: false,

  availableRoots: getAllRoots(),
  availableScales: getAvailableScales(),
  availableChords: getAvailableChords(),

  // ── Actions ────────────────────────────────────────────────────────────────

  // A new root or type means a different set of fingerings, so the chord
  // shape resets to the easiest one (nearest the nut) rather than keeping an
  // index that pointed at some unrelated grip.
  setRoot: (root) =>
    set((state) => ({ root, selectedShapeIndex: 0, ...refresh(state, { root, selectedShapeIndex: 0 }) })),

  setType: (type) =>
    set((state) => ({ type, selectedShapeIndex: 0, ...refresh(state, { type, selectedShapeIndex: 0 }) })),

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

      // Fresh start for the mode being entered: scales open on the whole-neck
      // overview, chords on their easiest fingering.
      const overrides = {
        mode,
        type: newType,
        selectedPositionIndex: null,
        selectedShapeIndex: 0,
      }
      return { ...overrides, ...refresh(state, overrides) }
    }),

  setFretCount: (fretCount) => set((state) => refresh(state, { fretCount })),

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

  // Shows one diatonic chord on the fretboard without touching the selected
  // key, so the player can click through all 7 chords in sequence and see a
  // real, playable grip for each.
  selectDiatonicChord: (chord) =>
    set((state) => {
      const overrides = {
        root: chord.root,
        type: chord.chordType,
        mode: 'chord' as DisplayMode,
        selectedShapeIndex: 0,
      }
      return { ...overrides, ...refresh(state, overrides) }
    }),

  setSelectedPosition: (selectedPositionIndex) =>
    set((state) => ({ selectedPositionIndex, ...refresh(state, { selectedPositionIndex }) })),

  setSelectedShape: (selectedShapeIndex) =>
    set((state) => ({ selectedShapeIndex, ...refresh(state, { selectedShapeIndex }) })),

  // Switching instrument changes the tuning (and string count) under the
  // current query. Fret count resets to the new instrument's sensible
  // default, and both the scale position and the chord shape reset, since
  // neither carries over to a different tuning.
  setInstrument: (instrument) =>
    set((state) => {
      storeInstrument(instrument)
      const config = INSTRUMENTS[instrument]
      const overrides = {
        instrument,
        tuning: config.tuning,
        fretCount: config.defaultFretCount,
        selectedPositionIndex: null,
        selectedShapeIndex: 0,
      }
      return { ...overrides, ...refresh(state, overrides) }
    }),

  setLanguage: (language) => {
    storeLanguage(language)
    set({ language })
  },
}))
