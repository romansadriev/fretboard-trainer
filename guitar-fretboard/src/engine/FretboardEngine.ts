/**
 * FretboardEngine — pure TypeScript business logic module.
 *
 * This module is the ONLY place in the codebase that imports from tonal.js.
 * UI components must never import tonal directly.
 *
 * Responsibilities:
 *  - Compute note names for each string/fret position
 *  - Determine which notes belong to a given scale or chord
 *  - Return a ready-to-render FretboardMatrix
 */

import { Note, Scale, Chord } from '@tonaljs/tonal'

import type {
  ChordShape,
  ChordType,
  DiatonicChord,
  FretData,
  FretboardMatrix,
  FretboardQuery,
  InstrumentId,
  KeyQuality,
  NoteName,
  PlaybackNote,
  ScalePosition,
  StringData,
} from './types'
import { INSTRUMENTS, STANDARD_TUNING } from './types'
import { FIXED_SHAPES, MOVABLE_SHAPES } from './chordShapes'

const DEFAULT_FRET_COUNT = 15

/**
 * Computes the note name at a given fret on a given open string.
 *
 * @param openNote - Open string note name, e.g. "E2"
 * @param fretIndex - Number of semitones above the open note
 * @returns Full note name with octave, e.g. "G#2"
 */
function getNoteAtFret(openNote: NoteName, fretIndex: number): NoteName {
  const midi = Note.midi(openNote)
  if (midi === null) {
    throw new Error(`Invalid note name: "${openNote}"`)
  }
  const resultNote = Note.fromMidi(midi + fretIndex)
  return resultNote
}

/**
 * Returns the set of pitch classes (without octave) that belong to a scale.
 *
 * @param root - Root pitch class, e.g. "C", "F#"
 * @param scaleName - Scale type name as used by tonal.js
 */
function getScaleNotes(root: string, scaleName: string): Set<string> {
  const scale = Scale.get(`${root} ${scaleName}`)
  if (scale.empty) {
    throw new Error(`Unknown scale: "${root} ${scaleName}"`)
  }
  // Normalize enharmonic equivalents by using MIDI pitch class
  const pitchClasses = new Set<string>()
  for (const note of scale.notes) {
    const pc = Note.pitchClass(note)
    pitchClasses.add(pc)
    // Also add enharmonic equivalent to handle, e.g., C# / Db
    const enharmonic = Note.enharmonic(pc)
    if (enharmonic) pitchClasses.add(enharmonic)
  }
  return pitchClasses
}

/**
 * Returns the set of pitch classes that belong to a chord.
 *
 * @param root - Root pitch class, e.g. "C", "F#"
 * @param chordName - Chord type name as used by tonal.js
 */
function getChordNotes(root: string, chordName: string): Set<string> {
  const chord = Chord.get(`${root} ${chordName}`)
  if (chord.empty) {
    throw new Error(`Unknown chord: "${root} ${chordName}"`)
  }
  const pitchClasses = new Set<string>()
  for (const note of chord.notes) {
    const pc = Note.pitchClass(note)
    pitchClasses.add(pc)
    const enharmonic = Note.enharmonic(pc)
    if (enharmonic) pitchClasses.add(enharmonic)
  }
  return pitchClasses
}

/**
 * Normalizes a pitch class for comparison, handling enharmonics.
 * Returns the chroma number (0-11) for the given pitch class.
 */
function getChroma(pitchClass: string): number | null {
  return Note.chroma(pitchClass) ?? null
}

/**
 * Builds fret data for a single string.
 *
 * @param stringIndex - Index of the string (0 = lowest, 5 = highest)
 * @param openNote - Open string note name
 * @param activeNotes - Set of pitch classes that are active (in scale/chord)
 * @param rootChroma - Chroma of the root note (0-11), used to mark root notes
 * @param fretCount - Total number of frets to compute
 */
function buildStringData(
  stringIndex: number,
  openNote: NoteName,
  activeNotes: Set<string>,
  rootChroma: number,
  fretCount: number,
): StringData {
  const frets: FretData[] = []

  for (let fretIndex = 0; fretIndex <= fretCount; fretIndex++) {
    const noteName = getNoteAtFret(openNote, fretIndex)
    const pitchClass = Note.pitchClass(noteName)
    const midi = Note.midi(noteName) ?? 0
    const chroma = getChroma(pitchClass) ?? 0

    const isActive = activeNotes.has(pitchClass)
    const isRoot = chroma === rootChroma

    frets.push({
      fretIndex,
      midi,
      noteName,
      pitchClass,
      isActive,
      isRoot,
    })
  }

  return {
    stringIndex,
    openNote,
    frets,
  }
}

/**
 * Main engine function. Computes the full fretboard matrix for a given query.
 *
 * @param query - Parameters describing what scale/chord to display
 * @param tuning - Array of open string note names (low to high). Defaults to standard tuning.
 * @returns FretboardMatrix — array of StringData, one per string
 *
 * @example
 * const matrix = computeFretboard({ root: 'C', type: 'major', mode: 'scale' })
 * // matrix[0].frets[3].isActive === true  // F on low E string
 */
export function computeFretboard(
  query: FretboardQuery,
  tuning: NoteName[] = STANDARD_TUNING,
): FretboardMatrix {
  const { root, type, mode, fretCount = DEFAULT_FRET_COUNT } = query

  // Get the set of active pitch classes
  const activeNotes =
    mode === 'scale'
      ? getScaleNotes(root, type)
      : getChordNotes(root, type)

  // Always include the root itself (handles edge cases in some tonal scales)
  const rootPc = Note.pitchClass(root)
  activeNotes.add(rootPc)
  const rootEnharmonic = Note.enharmonic(rootPc)
  if (rootEnharmonic) activeNotes.add(rootEnharmonic)

  const rootChroma = getChroma(rootPc) ?? 0

  // Build a StringData for each string
  const matrix: FretboardMatrix = tuning.map((openNote, stringIndex) =>
    buildStringData(stringIndex, openNote, activeNotes, rootChroma, fretCount),
  )

  return matrix
}

/**
 * Extracts the currently active notes from a fretboard matrix, deduplicated
 * by pitch (MIDI number) and sorted ascending, each carrying the exact
 * string/fret position it was found at. Used to "play" the displayed scale
 * or chord as an audio sequence while highlighting each note on the neck as
 * it sounds — so the player can see exactly which fret is making the sound.
 *
 * When the same pitch is reachable on more than one string (true for almost
 * every note on a guitar), the LOWEST fret occurrence is preferred. This
 * keeps playback in natural, easy-to-reach positions and spreads notes
 * across neighboring strings the way a guitarist actually would — instead
 * of exhausting one string's entire range (e.g. all the way to fret 15 on
 * the low E) before jumping to the next string for the remaining pitches.
 *
 * @example
 * getOrderedActiveNotes(computeFretboard({ root: 'E', type: 'minor pentatonic', mode: 'scale' }))
 * // → [{ noteName: 'E2', stringIndex: 0, fretIndex: 0, midi: 40 }, ...] ascending
 */
export function getOrderedActiveNotes(matrix: FretboardMatrix): PlaybackNote[] {
  const byMidi = new Map<number, PlaybackNote>()
  for (const string of matrix) {
    for (const fret of string.frets) {
      if (!fret.isActive) continue
      const existing = byMidi.get(fret.midi)
      if (!existing || fret.fretIndex < existing.fretIndex) {
        byMidi.set(fret.midi, {
          noteName: fret.noteName,
          midi: fret.midi,
          stringIndex: string.stringIndex,
          fretIndex: fret.fretIndex,
        })
      }
    }
  }
  return Array.from(byMidi.values()).sort((a, b) => a.midi - b.midi)
}

/**
 * Returns a human-readable label for the current selection, e.g. "C major scale"
 */
export function getSelectionLabel(query: FretboardQuery): string {
  const modeLabel = query.mode === 'scale' ? 'scale' : 'chord'
  return `${query.root} ${query.type} ${modeLabel}`
}

/**
 * Returns the notes a scale or chord is built from, in their natural order
 * starting at the root (e.g. F major chord → ["F", "A", "C"]) — independent
 * of where those notes happen to fall on the fretboard. Lets the UI spell
 * out "what notes make up this chord/scale" instead of making the player
 * infer it by scanning the highlighted frets.
 */
export function getToneNames(query: Pick<FretboardQuery, 'root' | 'type' | 'mode'>): string[] {
  const { root, type, mode } = query
  const result = mode === 'chord' ? Chord.get(`${root} ${type}`) : Scale.get(`${root} ${type}`)
  if (result.empty) return []
  return result.notes.map((n) => Note.pitchClass(n))
}

/**
 * Returns list of all available scale names (for UI dropdowns).
 */
export function getAvailableScales(): string[] {
  return [
    'major',
    'minor',
    'major pentatonic',
    'minor pentatonic',
    'blues',
    'dorian',
    'mixolydian',
    'harmonic minor',
  ]
}

/**
 * Returns list of all available chord types (for UI dropdowns).
 */
export function getAvailableChords(): string[] {
  return [
    'major',
    'minor',
    'diminished',
    'dominant seventh',
    'major seventh',
    'minor seventh',
  ]
}

/** Chord quality (roman numeral + chord type) for each scale degree of a major key. */
const MAJOR_KEY_DEGREES: { romanNumeral: string; chordType: ChordType }[] = [
  { romanNumeral: 'I', chordType: 'major' },
  { romanNumeral: 'ii', chordType: 'minor' },
  { romanNumeral: 'iii', chordType: 'minor' },
  { romanNumeral: 'IV', chordType: 'major' },
  { romanNumeral: 'V', chordType: 'major' },
  { romanNumeral: 'vi', chordType: 'minor' },
  { romanNumeral: 'vii°', chordType: 'diminished' },
]

/** Chord quality (roman numeral + chord type) for each scale degree of a natural minor key. */
const MINOR_KEY_DEGREES: { romanNumeral: string; chordType: ChordType }[] = [
  { romanNumeral: 'i', chordType: 'minor' },
  { romanNumeral: 'ii°', chordType: 'diminished' },
  { romanNumeral: 'III', chordType: 'major' },
  { romanNumeral: 'iv', chordType: 'minor' },
  { romanNumeral: 'v', chordType: 'minor' },
  { romanNumeral: 'VI', chordType: 'major' },
  { romanNumeral: 'VII', chordType: 'major' },
]

/**
 * Returns all 7 diatonic chords for a given key (root + major/minor).
 * Each chord is built on a scale degree using standard tertian harmony
 * (triads stacked from the natural major or natural minor scale).
 *
 * @example
 * getDiatonicChords('C', 'major')
 * // → [{degree:1, romanNumeral:'I', root:'C', chordType:'major'}, ...]
 */
export function getDiatonicChords(root: string, keyQuality: KeyQuality): DiatonicChord[] {
  const scale = Scale.get(`${root} ${keyQuality}`)
  if (scale.empty) {
    throw new Error(`Unknown key: "${root} ${keyQuality}"`)
  }
  const degrees = keyQuality === 'major' ? MAJOR_KEY_DEGREES : MINOR_KEY_DEGREES

  return scale.notes.map((note, i) => ({
    degree: i + 1,
    romanNumeral: degrees[i].romanNumeral,
    root: Note.pitchClass(note),
    chordType: degrees[i].chordType,
  }))
}

/**
 * Returns all 12 chromatic pitch classes for root selection.
 */
export function getAllRoots(): string[] {
  return ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
}

/** How many frets to scan on the low string when deriving canonical positions. */
const POSITION_SCAN_FRETS = 24

/**
 * Computes the canonical scale "positions" (boxes) — the compact,
 * hand-span-sized fingering patterns guitarists traditionally learn one at a
 * time, e.g. the 5 minor-pentatonic boxes, generalized to any scale and root.
 *
 * Construction: on the low string, find every active-note fret starting from
 * the root. Position N spans from the N-th tone to the (N+1)-th (inclusive)
 * — applying that same absolute fret window to every string yields the
 * traditional box shape. This is verified against the textbook
 * A-minor-pentatonic "Position 1" (frets 5–8).
 *
 * Scales only: chords use real fingerings from `getChordShapes()` instead.
 * Boxes work for scales because a scale box is genuinely "every scale note
 * in this fret window" — something a player walks through one note at a
 * time. A chord is the opposite: one fret per string, held at once, with
 * some strings muted, so the same window logic produced unplayable grips.
 *
 * The number of positions equals the number of distinct notes per octave
 * (5 for pentatonic scales, 6 for blues, 7 for major/minor/modes).
 *
 * @example
 * getScalePositions({ root: 'A', type: 'minor pentatonic', mode: 'scale' })
 * // → [{ index: 1, startFret: 5, endFret: 8 }, { index: 2, startFret: 8, endFret: 10 }, ...]
 */
export function getScalePositions(
  query: FretboardQuery,
  tuning: NoteName[] = STANDARD_TUNING,
): ScalePosition[] {
  const matrix = computeFretboard({ ...query, fretCount: POSITION_SCAN_FRETS }, tuning)
  const lowString = matrix[0]

  const rootFret = lowString?.frets.find((f) => f.isActive && f.isRoot)?.fretIndex
  const activeFrets = lowString?.frets.filter((f) => f.isActive).map((f) => f.fretIndex) ?? []
  if (rootFret === undefined || activeFrets.length === 0) return []

  const startIdx = activeFrets.indexOf(rootFret)
  const notesPerOctave = activeFrets.filter((f) => f >= rootFret && f < rootFret + 12).length
  if (notesPerOctave === 0) return []

  // Collect notesPerOctave + 1 anchor frets starting at the root, wrapping
  // into the next octave (+12) if the scan range runs out.
  const anchors: number[] = []
  for (let i = 0; i <= notesPerOctave; i++) {
    const idx = startIdx + i
    anchors.push(
      idx < activeFrets.length ? activeFrets[idx]! : activeFrets[idx - notesPerOctave]! + 12,
    )
  }

  const positions: ScalePosition[] = []
  for (let i = 0; i < notesPerOctave; i++) {
    positions.push({ index: i + 1, startFret: anchors[i]!, endFret: anchors[i + 1]! })
  }
  return positions
}

/** Chord shapes are never generated above this fret — they'd run off the neck. */
const MAX_SHAPE_BASE_FRET = 12

/**
 * Returns the real, playable fingerings for a chord on a given instrument,
 * easiest first (open shapes near the nut, then barre shapes up the neck).
 *
 * The shapes come from the curated tables in ./chordShapes.ts, not from the
 * chord's notes: a beginner asking for "C major" needs the grip everyone
 * means by that (x-3-2-0-1-0), not an arbitrary selection of frets that
 * happen to carry C, E and G. Movable shapes are transposed here to put
 * their root on the requested pitch class; identical results are collapsed,
 * so an open chord listed in both tables appears once.
 *
 * Bass returns an empty list on purpose — bassists play chord tones, not grips.
 *
 * @example
 * getChordShapes('C', 'major', 'guitar')
 * // → open C (frets 1-3), A-shape barre at 3, E-shape barre at 8
 */
export function getChordShapes(
  root: string,
  chordType: ChordType,
  instrument: InstrumentId,
): ChordShape[] {
  const rootChroma = getChroma(root)
  if (rootChroma === null) return []

  const tuning = INSTRUMENTS[instrument].tuning
  const shapes: ChordShape[] = []

  const fixed = FIXED_SHAPES[instrument][chordType]?.[root]
  if (fixed) shapes.push(toChordShape(fixed.frets, fixed.fingers, false))

  for (const template of MOVABLE_SHAPES[instrument][chordType] ?? []) {
    const openNote = tuning[template.rootString]
    const openChroma = openNote === undefined ? null : getChroma(Note.pitchClass(openNote))
    if (openChroma === null) continue

    // Slide the shape up until its root lands on the requested pitch class
    const baseFret = (((rootChroma - openChroma - template.rootOffset) % 12) + 12) % 12
    if (baseFret > MAX_SHAPE_BASE_FRET) continue

    const frets = template.offsets.map((offset) => (offset === null ? null : offset + baseFret))
    shapes.push(toChordShape(frets, template.fingers, template.barre))
  }

  const unique = new Map<string, ChordShape>()
  for (const shape of shapes) {
    const key = shape.frets.join(',')
    if (!unique.has(key)) unique.set(key, shape)
  }

  return Array.from(unique.values()).sort((a, b) => a.baseFret - b.baseFret)
}

/** Packages a concrete fret list into a ChordShape, deriving baseFret/kind. */
function toChordShape(
  frets: (number | null)[],
  fingers: (number | null)[],
  barre: boolean,
): ChordShape {
  const frettedFrets = frets.filter((f): f is number => f !== null && f > 0)
  const baseFret = frettedFrets.length > 0 ? Math.min(...frettedFrets) : 0
  const hasOpenString = frets.some((f) => f === 0)

  return {
    frets,
    // An open string is played with no finger at all, whatever the template says
    fingers: frets.map((fret, i) => (fret === null || fret === 0 ? null : fingers[i] ?? null)),
    baseFret,
    kind: hasOpenString ? 'open' : barre ? 'barre' : 'movable',
  }
}

/**
 * Restricts a fretboard matrix to a single chord fingering: only the shape's
 * own frets stay active, every string it doesn't play is flagged `isMuted`
 * (drawn as "×"), and each note carries the finger that frets it.
 */
export function applyChordShape(matrix: FretboardMatrix, shape: ChordShape): FretboardMatrix {
  return matrix.map((string, stringIndex) => {
    const shapeFret = shape.frets[stringIndex] ?? null

    return {
      ...string,
      isMuted: shapeFret === null,
      frets: string.frets.map((fret) =>
        fret.fretIndex === shapeFret
          ? { ...fret, isActive: true, finger: shape.fingers[stringIndex] ?? null }
          : { ...fret, isActive: false, isRoot: false, finger: null },
      ),
    }
  })
}

/**
 * Restricts a fretboard matrix to a single scale position by clearing
 * isActive/isRoot outside the position's fret window. Passing `null` returns
 * the matrix unchanged (whole-neck view).
 */
export function applyPositionFilter(
  matrix: FretboardMatrix,
  position: ScalePosition | null,
): FretboardMatrix {
  if (!position) return matrix
  return matrix.map((string) => ({
    ...string,
    frets: string.frets.map((fret) => {
      const inWindow = fret.fretIndex >= position.startFret && fret.fretIndex <= position.endFret
      return inWindow ? fret : { ...fret, isActive: false, isRoot: false }
    }),
  }))
}
