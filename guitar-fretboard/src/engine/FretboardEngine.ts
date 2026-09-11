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
  ChordType,
  DiatonicChord,
  FretData,
  FretboardMatrix,
  FretboardQuery,
  KeyQuality,
  NoteName,
  PlaybackNote,
  ScalePosition,
  StringData,
} from './types'
import { STANDARD_TUNING } from './types'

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
 * Finds the string on which the root note falls closest to the nut (the
 * smallest fret index where an active, root-pitch-class note occurs).
 */
function findClosestRootString(matrix: FretboardMatrix): StringData | undefined {
  let best: StringData | undefined
  let bestFret = Infinity
  for (const string of matrix) {
    const fret = string.frets.find((f) => f.isActive && f.isRoot)?.fretIndex
    if (fret !== undefined && fret < bestFret) {
      bestFret = fret
      best = string
    }
  }
  return best
}

/**
 * Computes the canonical "positions" (boxes) for a scale or chord — the
 * compact, hand-span-sized fingering patterns guitarists traditionally learn
 * one at a time (e.g. the 5 minor-pentatonic boxes), generalized to work for
 * any scale/chord type and root. For a chord this doubles as a "voicing
 * finder": instead of every occurrence of the chord's notes lit up across
 * the whole neck at once (hard to read as "one shape to play"), each
 * position is one compact group of those notes near each other.
 *
 * Construction: on one reference string, find every active-note fret
 * starting from the root. Position N spans from the N-th tone to the
 * (N+1)-th (inclusive) — applying that same absolute fret window to every
 * string yields the traditional box shape.
 *
 * Which string is the reference depends on mode:
 *  - Scales always use the low string (string index 0) — that's the actual
 *    textbook convention (e.g. "A minor pentatonic Position 1" = frets 5–8,
 *    anchored on the low E).
 *  - Chords use whichever string puts the root closest to the nut. Anchoring
 *    a chord to the low string regardless of the root would put Position 1
 *    far up the neck for roots that only occur late on that string (e.g. C
 *    major on standard guitar tuning: C isn't on the low E until fret 8,
 *    even though it's on the B string at fret 1) — the opposite of what
 *    "Position 1" should mean.
 *
 * The number of positions equals the number of distinct notes per octave
 * (5 for pentatonic scales, 6 for blues, 7 for major/minor/modes, 3-4 for
 * most chords) — this count is the same regardless of which string is used
 * as the reference, since every pitch class recurs exactly once per 12
 * frets on any single string.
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
  const referenceString = query.mode === 'chord' ? findClosestRootString(matrix) : matrix[0]

  const rootFret = referenceString?.frets.find((f) => f.isActive && f.isRoot)?.fretIndex
  const activeFrets = referenceString?.frets.filter((f) => f.isActive).map((f) => f.fretIndex) ?? []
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

/**
 * For chord display: keeps only the occurrence of each string's chord tones
 * that sits closest to the nut (the first active fret found scanning low to
 * high), clearing any later duplicate on that same string.
 *
 * Within one position window, a chord's few notes often recur more than
 * once per string (e.g. F major's F and A both fall within frets 1-5 on the
 * high E string) — highlighting all of them isn't a single fingerable shape,
 * just every spot those notes exist. This turns that into exactly one fret
 * per string: a "primary" chord shape a beginner can actually place fingers
 * on. Intentionally not used for scales — scale boxes legitimately use more
 * than one fret per string.
 */
export function reduceChordToOneNotePerString(matrix: FretboardMatrix): FretboardMatrix {
  return matrix.map((string) => {
    let kept = false
    return {
      ...string,
      frets: string.frets.map((fret) => {
        if (!fret.isActive) return fret
        if (kept) return { ...fret, isActive: false, isRoot: false }
        kept = true
        return fret
      }),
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
