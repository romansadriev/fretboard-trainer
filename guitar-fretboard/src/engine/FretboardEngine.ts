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
  MidiNote,
  NoteName,
  PlaybackNote,
  ScalePosition,
  StringData,
} from './types'
import { INSTRUMENTS, STANDARD_TUNING } from './types'
import { FIXED_SHAPES, MOVABLE_SHAPES } from './chordShapes'

const DEFAULT_FRET_COUNT = 15

/**
 * The app's single spelling for the 12 pitch classes: sharps, matching the
 * root buttons in the UI and the sample filenames in public/sounds.
 *
 * Everything visible has to agree. tonal spells black keys as flats
 * ("Db3"), which meant the neck labelled the note under a "C#" button as
 * "Db" — and, worse, the audio player looked for a "Db3.wav" that doesn't
 * exist (samples are named Cs3.wav), so every black key fell back to the
 * synthesized tone. Naming is settled here, once.
 */
const SHARP_PITCH_CLASSES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']

/** Pitch class of a MIDI note in the app's spelling, e.g. 61 → "C#". */
function pitchClassOf(midi: MidiNote): string {
  return SHARP_PITCH_CLASSES[((midi % 12) + 12) % 12]!
}

/** Note name with octave in the app's spelling, e.g. 61 → "C#4". */
function noteNameOf(midi: MidiNote): NoteName {
  return `${pitchClassOf(midi)}${Math.floor(midi / 12) - 1}`
}

/**
 * Re-spells any pitch class tonal hands back ("Eb", "F##", "B#") into the
 * app's sharps, which is what the root buttons, the note dots on the neck and
 * the sample filenames all use. Returns null for anything unrecognizable.
 *
 * Without this the key of D# major offered a chord labelled "F## minor" whose
 * own note list read "G, A#, D", and no root button lit up for it.
 */
function toAppSpelling(pitchClass: string): string | null {
  const chroma = Note.chroma(pitchClass)
  return chroma === undefined ? null : SHARP_PITCH_CLASSES[chroma]!
}


/**
 * Returns the chromas (0-11) that belong to a scale.
 *
 * Chromas, not names: tonal spells exotic keys with double sharps ("F##" in
 * D# major), so matching notes by name needed enharmonic juggling and could
 * silently miss a note. A chroma is the same number no matter how it's spelled.
 *
 * @param root - Root pitch class, e.g. "C", "F#"
 * @param scaleName - Scale type name as used by tonal.js
 */
function getScaleChromas(root: string, scaleName: string): Set<number> {
  const scale = Scale.get(`${root} ${scaleName}`)
  if (scale.empty) {
    throw new Error(`Unknown scale: "${root} ${scaleName}"`)
  }
  return toChromaSet(scale.notes)
}

/**
 * Returns the chromas (0-11) that belong to a chord.
 *
 * @param root - Root pitch class, e.g. "C", "F#"
 * @param chordName - Chord type name as used by tonal.js
 */
function getChordChromas(root: string, chordName: string): Set<number> {
  const chord = Chord.get(`${root} ${chordName}`)
  if (chord.empty) {
    throw new Error(`Unknown chord: "${root} ${chordName}"`)
  }
  return toChromaSet(chord.notes)
}

function toChromaSet(notes: string[]): Set<number> {
  const chromas = new Set<number>()
  for (const note of notes) {
    const chroma = Note.chroma(note)
    if (chroma !== undefined) chromas.add(chroma)
  }
  return chromas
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
 * @param activeChromas - Chromas (0-11) that are active (in scale/chord)
 * @param rootChroma - Chroma of the root note (0-11), used to mark root notes
 * @param fretCount - Total number of frets to compute
 */
function buildStringData(
  stringIndex: number,
  openNote: NoteName,
  activeChromas: Set<number>,
  rootChroma: number,
  fretCount: number,
): StringData {
  const frets: FretData[] = []
  const openMidi = Note.midi(openNote)
  if (openMidi === null) throw new Error(`Invalid note name: "${openNote}"`)

  for (let fretIndex = 0; fretIndex <= fretCount; fretIndex++) {
    const midi = openMidi + fretIndex
    const chroma = ((midi % 12) + 12) % 12

    frets.push({
      fretIndex,
      midi,
      noteName: noteNameOf(midi),
      pitchClass: pitchClassOf(midi),
      isActive: activeChromas.has(chroma),
      isRoot: chroma === rootChroma,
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

  const activeChromas =
    mode === 'scale' ? getScaleChromas(root, type) : getChordChromas(root, type)

  // Always include the root itself (handles edge cases in some tonal scales)
  const rootChroma = getChroma(Note.pitchClass(root)) ?? 0
  activeChromas.add(rootChroma)

  return tuning.map((openNote, stringIndex) =>
    buildStringData(stringIndex, openNote, activeChromas, rootChroma, fretCount),
  )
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

  // Re-spelled into the app's sharps so the list matches the dots on the neck.
  // tonal is theoretically correct ("C# major" = C#, D#, E#, F#, G#, A#, B#),
  // but a beginner reading "E#" would look for it on the neck and find "F".
  return result.notes.flatMap((note) => {
    const chroma = Note.chroma(note)
    return chroma === undefined ? [] : [SHARP_PITCH_CLASSES[chroma]!]
  })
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
    romanNumeral: degrees[i]!.romanNumeral,
    // Sharps, like everything else the player can see or click. Tonal spells
    // these degrees the theoretically correct way ("Eb" in C minor, "F##" in
    // D# major); a beginner looking for F## on the neck finds G.
    root: toAppSpelling(Note.pitchClass(note)) ?? Note.pitchClass(note),
    chordType: degrees[i]!.chordType,
  }))
}

/**
 * Returns all 12 chromatic pitch classes for root selection.
 */
export function getAllRoots(): string[] {
  return ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
}

/** Longest neck any supported instrument has — the default scan depth. */
const POSITION_SCAN_FRETS = 24

/**
 * Computes the canonical scale "positions" (boxes) — the compact,
 * hand-span-sized fingering patterns guitarists traditionally learn one at a
 * time, e.g. the 5 minor-pentatonic boxes, generalized to any scale and root.
 *
 * Construction: on the lowest-sounding string, find every active-note fret
 * starting from the root; each one anchors a position. The window is then a hand span from
 * that anchor, which is what a box actually is — applying the same absolute
 * fret window to every string yields the traditional shape. Verified against
 * the textbook A-minor-pentatonic "Position 1" (frets 5–8).
 *
 * The window is a fixed span rather than "up to the next note on the low
 * string", because that gap is only one fret wherever the scale has two
 * semitones in a row (the 3rd-4th and 7th-8th degrees of a major scale, the
 * ♭5 of the blues scale). Those slivers left whole strings empty and
 * sometimes didn't even contain the root, so they weren't boxes at all.
 * Consecutive boxes therefore overlap — which is how they really work.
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
  maxFret: number = POSITION_SCAN_FRETS,
): ScalePosition[] {
  // The blues scale is learned as the five pentatonic boxes with the blue
  // note added inside them, not as six boxes of its own — so its positions
  // are anchored on the pentatonic it's built from. The ♭5 still lights up
  // on the neck; it just doesn't start a box of its own.
  const anchorType = query.type === 'blues' ? 'minor pentatonic' : query.type
  const matrix = computeFretboard({ ...query, type: anchorType, fretCount: maxFret }, tuning)

  // Anchor on the LOWEST-SOUNDING string, not on matrix[0]. They're the same
  // thing on a guitar or a bass, but a ukulele is re-entrant: its 4th string
  // (G) is pitched above its 3rd (C). Scanning it put every box of C minor
  // five frets up the neck when the C is sitting right there at the nut.
  const lowString = matrix.reduce((lowest, string) =>
    (string.frets[0]?.midi ?? Infinity) < (lowest.frets[0]?.midi ?? Infinity) ? string : lowest,
  )

  const rootFret = lowString.frets.find((f) => f.isActive && f.isRoot)?.fretIndex
  const activeFrets = lowString.frets.filter((f) => f.isActive).map((f) => f.fretIndex)
  if (rootFret === undefined || activeFrets.length === 0) return []

  const startIdx = activeFrets.indexOf(rootFret)
  const notesPerOctave = activeFrets.filter((f) => f >= rootFret && f < rootFret + 12).length
  if (notesPerOctave === 0) return []

  // How wide a box has to be to hold a full octave of the scale: seven-note
  // scales sit two notes to a string, so they need more room than the
  // wider-spaced pentatonics — and an instrument with fewer strings needs one
  // extra fret to fit the same octave (on a 4-string bass a three-fret
  // pentatonic box can miss the root entirely).
  const span = (notesPerOctave >= 6 ? 4 : 3) + (tuning.length < 6 ? 1 : 0)

  const positions: ScalePosition[] = []
  for (let i = 0; i < notesPerOctave; i++) {
    const idx = startIdx + i
    let startFret =
      idx < activeFrets.length ? activeFrets[idx]! : activeFrets[idx - notesPerOctave]! + 12

    // A box that would hang off the end of the neck is the same box an octave
    // lower, and that one is actually reachable. (A ukulele has 18 frets at
    // most, so the top positions of a 7-note scale would otherwise be shown
    // cut in half — missing notes the player is told the box contains.)
    while (startFret + span > maxFret && startFret - 12 >= 0) startFret -= 12

    positions.push({
      index: i + 1,
      startFret,
      // The last boxes sit at the end of the neck; they stop where it does.
      endFret: Math.min(startFret + span, maxFret),
    })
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
  if (fixed) shapes.push(toChordShape(fixed.frets, fixed.fingers))

  for (const template of MOVABLE_SHAPES[instrument][chordType] ?? []) {
    const openNote = tuning[template.rootString]
    const openChroma = openNote === undefined ? null : getChroma(Note.pitchClass(openNote))
    if (openChroma === null) continue

    // Slide the shape up until its root lands on the requested pitch class
    const baseFret = (((rootChroma - openChroma - template.rootOffset) % 12) + 12) % 12
    if (baseFret > MAX_SHAPE_BASE_FRET) continue

    const frets = template.offsets.map((offset) => (offset === null ? null : offset + baseFret))
    shapes.push(toChordShape(frets, template.fingers))
  }

  const unique = new Map<string, ChordShape>()
  for (const shape of shapes) {
    const key = shape.frets.join(',')
    if (!unique.has(key)) unique.set(key, shape)
  }
  const all = Array.from(unique.values()).sort((a, b) => a.baseFret - b.baseFret)

  // Drop grips that run off the end of the instrument's neck (a ukulele shape
  // at fret 13 is past the body). Never drop the last one, though — a chord
  // with no fingering at all would be worse than an awkward one.
  const neckLength = INSTRUMENTS[instrument].defaultFretCount
  const onNeck = all.filter(
    (shape) => Math.max(...shape.frets.filter((f): f is number => f !== null)) <= neckLength,
  )
  return onNeck.length > 0 ? onNeck : all
}

/**
 * Packages a concrete fret list into a ChordShape, deriving baseFret/kind.
 *
 * Whether a grip is a barre is read off the grip itself — two or more played
 * strings sharing its lowest fret — rather than taken from a flag on the
 * template. The flag described where the shape usually lives (the A-shape
 * really is a barre up the neck), but a template like the ukulele's D shape
 * puts only ONE string on its base fret, so moved up it was announced as
 * "Баррэ, 10 лад" for a grip that bars nothing.
 */
function toChordShape(frets: (number | null)[], fingers: (number | null)[]): ChordShape {
  const frettedFrets = frets.filter((f): f is number => f !== null && f > 0)
  const baseFret = frettedFrets.length > 0 ? Math.min(...frettedFrets) : 0
  const hasOpenString = frets.some((f) => f === 0)
  const stringsOnBaseFret = frettedFrets.filter((f) => f === baseFret).length

  return {
    frets,
    // An open string is played with no finger at all, whatever the template says
    fingers: frets.map((fret, i) => (fret === null || fret === 0 ? null : fingers[i] ?? null)),
    baseFret,
    kind: hasOpenString ? 'open' : stringsOnBaseFret >= 2 ? 'barre' : 'movable',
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
