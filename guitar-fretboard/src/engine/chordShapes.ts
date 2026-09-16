/**
 * Curated chord fingerings — the shapes guitarists and ukulele players
 * actually use, as printed in any chord book.
 *
 * Why a table instead of an algorithm: a chord is not just "the set of frets
 * where its notes occur". A player holds ONE fret per string, mutes some
 * strings entirely, and can only span about four frets with one hand.
 * Deriving shapes from chord tones produced note clusters that were
 * technically made of the right notes yet impossible to play (and often not
 * the chord anyone means when they say "C major"). So the shapes are written
 * down here, and `chordShapes.test.ts` verifies every single one against the
 * fretboard engine: the notes it sounds must really spell the chord, the
 * lowest sounded note must be the root, and the hand span must be playable.
 *
 * This file holds DATA only — no tonal.js, no note math. `getChordShapes()`
 * in FretboardEngine.ts turns it into concrete fingerings for a given root.
 */

import type { ChordType, InstrumentId } from './types'

/**
 * A shape that can slide up the neck: fret offsets relative to a base fret.
 * At base fret 0 these reproduce the familiar open chords they're named
 * after (the E-shape at fret 0 is literally open E), which is exactly why
 * the same table serves both open and barre chords.
 */
export interface MovableShapeTemplate {
  /** Fret offsets from the base fret, low→high. null = string not played. */
  offsets: (number | null)[]
  /** Fretting finger per string once the shape is moved up the neck. */
  fingers: (number | null)[]
  /** Index of the string carrying the chord root. */
  rootString: number
  /** The root's offset within the shape. */
  rootOffset: number
}

/** A fingering that only works for one specific root (the open chords). */
export interface FixedChordShape {
  /** Fret per string, low→high. null = not played, 0 = open. */
  frets: (number | null)[]
  fingers: (number | null)[]
}

type MovableTable = Partial<Record<ChordType, MovableShapeTemplate[]>>
/** Keyed by chord type, then by root pitch class (sharps, as getAllRoots returns). */
type FixedTable = Partial<Record<ChordType, Record<string, FixedChordShape>>>

// ───────────────────────────────────────────────────────────────────────────
// Guitar — standard tuning E A D G B E
// ───────────────────────────────────────────────────────────────────────────

const GUITAR_MOVABLE: MovableTable = {
  major: [
    // E-shape (root on 6th string): open E at fret 0, F at fret 1, …
    { offsets: [0, 2, 2, 1, 0, 0], fingers: [1, 3, 4, 2, 1, 1], rootString: 0, rootOffset: 0 },
    // A-shape (root on 5th string): open A at fret 0, B♭ at fret 1, …
    { offsets: [null, 0, 2, 2, 2, 0], fingers: [null, 1, 3, 3, 3, 1], rootString: 1, rootOffset: 0 },
  ],
  minor: [
    { offsets: [0, 2, 2, 0, 0, 0], fingers: [1, 3, 4, 1, 1, 1], rootString: 0, rootOffset: 0 },
    { offsets: [null, 0, 2, 2, 1, 0], fingers: [null, 1, 3, 4, 2, 1], rootString: 1, rootOffset: 0 },
  ],
  'dominant seventh': [
    { offsets: [0, 2, 0, 1, 0, 0], fingers: [1, 3, 1, 2, 1, 1], rootString: 0, rootOffset: 0 },
    { offsets: [null, 0, 2, 0, 2, 0], fingers: [null, 1, 3, 1, 4, 1], rootString: 1, rootOffset: 0 },
  ],
  'major seventh': [
    { offsets: [0, 2, 1, 1, 0, 0], fingers: [1, 4, 2, 3, 1, 1], rootString: 0, rootOffset: 0 },
    { offsets: [null, 0, 2, 1, 2, 0], fingers: [null, 1, 3, 2, 4, 1], rootString: 1, rootOffset: 0 },
  ],
  'minor seventh': [
    { offsets: [0, 2, 0, 0, 0, 0], fingers: [1, 3, 1, 1, 1, 1], rootString: 0, rootOffset: 0 },
    { offsets: [null, 0, 2, 0, 1, 0], fingers: [null, 1, 3, 1, 2, 1], rootString: 1, rootOffset: 0 },
  ],
  diminished: [
    // Root on the 5th string, e.g. A° = x 0 1 2 1 x
    { offsets: [null, 0, 1, 2, 1, null], fingers: [null, 1, 2, 4, 3, null], rootString: 1, rootOffset: 0 },
    // Root on the 4th string, e.g. D° = x x 0 1 3 1
    { offsets: [null, null, 0, 1, 3, 1], fingers: [null, null, 1, 2, 4, 3], rootString: 2, rootOffset: 0 },
  ],
}

/**
 * The open chords, with the fingering they're actually taught with.
 *
 * E- and A-rooted open chords are listed here even though the movable tables
 * already reproduce their frets at base fret 0, because a movable template
 * carries BARRE fingering: its index finger is committed to the bar, so the
 * remaining notes fall to the ring and little fingers. Slid down to the nut
 * there is no bar, and those same notes are taken by the index and middle
 * fingers instead — open E is 1-2-3 from the hand's point of view, never
 * 2-3-4. A fixed entry wins over a movable one in `getChordShapes()`, so
 * these are what a beginner is shown at the nut.
 */
const GUITAR_FIXED: FixedTable = {
  major: {
    C: { frets: [null, 3, 2, 0, 1, 0], fingers: [null, 3, 2, null, 1, null] },
    G: { frets: [3, 2, 0, 0, 0, 3], fingers: [2, 1, null, null, null, 3] },
    D: { frets: [null, null, 0, 2, 3, 2], fingers: [null, null, null, 1, 3, 2] },
    E: { frets: [0, 2, 2, 1, 0, 0], fingers: [null, 2, 3, 1, null, null] },
    A: { frets: [null, 0, 2, 2, 2, 0], fingers: [null, null, 1, 2, 3, null] },
  },
  minor: {
    D: { frets: [null, null, 0, 2, 3, 1], fingers: [null, null, null, 2, 3, 1] },
    E: { frets: [0, 2, 2, 0, 0, 0], fingers: [null, 2, 3, null, null, null] },
    A: { frets: [null, 0, 2, 2, 1, 0], fingers: [null, null, 2, 3, 1, null] },
  },
  'dominant seventh': {
    C: { frets: [null, 3, 2, 3, 1, 0], fingers: [null, 3, 2, 4, 1, null] },
    G: { frets: [3, 2, 0, 0, 0, 1], fingers: [3, 2, null, null, null, 1] },
    D: { frets: [null, null, 0, 2, 1, 2], fingers: [null, null, null, 2, 1, 3] },
    B: { frets: [null, 2, 1, 2, 0, 2], fingers: [null, 2, 1, 3, null, 4] },
    E: { frets: [0, 2, 0, 1, 0, 0], fingers: [null, 2, null, 1, null, null] },
    A: { frets: [null, 0, 2, 0, 2, 0], fingers: [null, null, 2, null, 3, null] },
  },
  'major seventh': {
    C: { frets: [null, 3, 2, 0, 0, 0], fingers: [null, 3, 2, null, null, null] },
    G: { frets: [3, 2, 0, 0, 0, 2], fingers: [3, 2, null, null, null, 1] },
    D: { frets: [null, null, 0, 2, 2, 2], fingers: [null, null, null, 1, 1, 1] },
    F: { frets: [null, null, 3, 2, 1, 0], fingers: [null, null, 3, 2, 1, null] },
    E: { frets: [0, 2, 1, 1, 0, 0], fingers: [null, 3, 1, 2, null, null] },
    A: { frets: [null, 0, 2, 1, 2, 0], fingers: [null, null, 2, 1, 3, null] },
  },
  'minor seventh': {
    D: { frets: [null, null, 0, 2, 1, 1], fingers: [null, null, null, 2, 1, 1] },
    E: { frets: [0, 2, 0, 0, 0, 0], fingers: [null, 2, null, null, null, null] },
    A: { frets: [null, 0, 2, 0, 1, 0], fingers: [null, null, 2, null, 1, null] },
  },
  diminished: {
    A: { frets: [null, 0, 1, 2, 1, null], fingers: [null, null, 1, 3, 2, null] },
    D: { frets: [null, null, 0, 1, 3, 1], fingers: [null, null, null, 1, 3, 2] },
  },
}

// ───────────────────────────────────────────────────────────────────────────
// Ukulele — GCEA (re-entrant)
// ───────────────────────────────────────────────────────────────────────────

const UKULELE_MOVABLE: MovableTable = {
  // A-shape at fret 0 is the open A chord (2 1 0 0)
  major: [
    { offsets: [2, 1, 0, 0], fingers: [3, 2, 1, 1], rootString: 0, rootOffset: 2 },
    // D-shape: root on the C string, open D chord (2 2 2 0) at fret 0
    { offsets: [2, 2, 2, 0], fingers: [2, 3, 4, 1], rootString: 1, rootOffset: 2 },
  ],
  minor: [
    { offsets: [2, 0, 0, 0], fingers: [2, 1, 1, 1], rootString: 0, rootOffset: 2 },
    // Dm-shape: root on the C string, so roots that land high with the shape
    // above (G♯m would need fret 13) get a reachable option down the neck.
    { offsets: [2, 2, 1, 0], fingers: [3, 4, 2, 1], rootString: 1, rootOffset: 2 },
  ],
  'dominant seventh': [
    { offsets: [0, 1, 0, 0], fingers: [1, 2, 1, 1], rootString: 3, rootOffset: 0 },
  ],
  'major seventh': [
    { offsets: [1, 1, 0, 0], fingers: [2, 3, 1, 1], rootString: 3, rootOffset: 0 },
  ],
  'minor seventh': [
    { offsets: [0, 0, 0, 0], fingers: [1, 1, 1, 1], rootString: 3, rootOffset: 0 },
  ],
  diminished: [
    { offsets: [3, 1, 0, 1], fingers: [4, 2, 1, 3], rootString: 3, rootOffset: 1 },
    // The same grip minus its highest note (the G string sits three frets up),
    // so roots whose full version runs past the 12th fret still have one that fits.
    { offsets: [null, 1, 0, 1], fingers: [null, 2, 1, 3], rootString: 3, rootOffset: 1 },
  ],
}

const UKULELE_FIXED: FixedTable = {
  major: {
    C: { frets: [0, 0, 0, 3], fingers: [null, null, null, 3] },
    F: { frets: [2, 0, 1, 0], fingers: [2, null, 1, null] },
    G: { frets: [0, 2, 3, 2], fingers: [null, 1, 3, 2] },
    E: { frets: [1, 4, 0, 2], fingers: [1, 4, null, 2] },
    // Same reason as the guitar's open E and A: at the nut these are held
    // with the index and middle fingers, not with the barre-shape's ring one.
    A: { frets: [2, 1, 0, 0], fingers: [2, 1, null, null] },
    D: { frets: [2, 2, 2, 0], fingers: [1, 2, 3, null] },
  },
  minor: {
    D: { frets: [2, 2, 1, 0], fingers: [3, 2, 1, null] },
    E: { frets: [0, 4, 3, 2], fingers: [null, 4, 3, 2] },
    G: { frets: [0, 2, 3, 1], fingers: [null, 2, 3, 1] },
    F: { frets: [1, 0, 1, 3], fingers: [1, null, 2, 4] },
    C: { frets: [0, 3, 3, 3], fingers: [null, 1, 2, 3] },
  },
  'dominant seventh': {
    A: { frets: [0, 1, 0, 0], fingers: [null, 1, null, null] },
    C: { frets: [0, 0, 0, 1], fingers: [null, null, null, 1] },
    G: { frets: [0, 2, 1, 2], fingers: [null, 2, 1, 3] },
    D: { frets: [2, 2, 2, 3], fingers: [1, 1, 1, 3] },
    F: { frets: [2, 3, 1, 0], fingers: [2, 3, 1, null] },
    B: { frets: [2, 3, 2, 2], fingers: [1, 3, 1, 1] },
  },
  'major seventh': {
    A: { frets: [1, 1, 0, 0], fingers: [1, 2, null, null] },
    C: { frets: [0, 0, 0, 2], fingers: [null, null, null, 2] },
    F: { frets: [2, 4, 1, 3], fingers: [2, 4, 1, 3] },
    G: { frets: [0, 2, 2, 2], fingers: [null, 1, 2, 3] },
    D: { frets: [2, 2, 2, 4], fingers: [1, 1, 1, 4] },
  },
  'minor seventh': {
    D: { frets: [2, 2, 1, 3], fingers: [2, 3, 1, 4] },
    E: { frets: [0, 2, 0, 2], fingers: [null, 1, null, 2] },
    G: { frets: [0, 2, 1, 1], fingers: [null, 3, 1, 2] },
    C: { frets: [3, 3, 3, 3], fingers: [1, 1, 1, 1] },
    F: { frets: [1, 3, 1, 3], fingers: [1, 3, 2, 4] },
  },
}

/**
 * Bass has no chord tables on purpose: bassists play roots and arpeggios,
 * not strummed grips, so for bass the app shows the chord's notes across the
 * neck instead of a fingering.
 */
export const MOVABLE_SHAPES: Record<InstrumentId, MovableTable> = {
  guitar: GUITAR_MOVABLE,
  ukulele: UKULELE_MOVABLE,
  bass: {},
}

export const FIXED_SHAPES: Record<InstrumentId, FixedTable> = {
  guitar: GUITAR_FIXED,
  ukulele: UKULELE_FIXED,
  bass: {},
}
