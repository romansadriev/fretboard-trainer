/**
 * Types for the Guitar Fretboard Trainer engine.
 * These are pure data structures with no UI or library dependencies.
 */

/** MIDI note number (0-127) */
export type MidiNote = number

/** Note name with octave, e.g. "E2", "A4", "C#3" */
export type NoteName = string

/** Represents a single fret position on the fretboard */
export interface FretData {
  /** Fret index (0 = open string) */
  fretIndex: number
  /** MIDI note number at this position */
  midi: MidiNote
  /** Full note name with octave, e.g. "E2" */
  noteName: NoteName
  /** Pitch class without octave, e.g. "E", "C#" */
  pitchClass: string
  /** Whether this fret belongs to the currently selected scale/chord */
  isActive: boolean
  /** Whether this note is the root of the scale/chord */
  isRoot: boolean
  /** Which finger frets this note in the current chord shape (1 = index … 4 = pinky) */
  finger?: number | null
}

/** Represents one guitar string */
export interface StringData {
  /** String index (0 = lowest string, typically E2) */
  stringIndex: number
  /** Open string note name, e.g. "E2" */
  openNote: NoteName
  /** Array of fret data for this string */
  frets: FretData[]
  /** True when the current chord shape does not play this string (marked "×") */
  isMuted?: boolean
}

/**
 * One real, playable chord fingering — the kind printed in a chord book.
 * Built from the curated shape tables in ./chordShapes.ts rather than derived
 * from chord tones, because a cluster of correct notes is not the same thing
 * as a shape a hand can actually hold.
 */
export interface ChordShape {
  /** Fret per string, low→high. null = string not played, 0 = open string */
  frets: (number | null)[]
  /** Fretting finger per string (1 = index … 4 = pinky), null = open or muted */
  fingers: (number | null)[]
  /** Lowest fretted fret of the shape (0 when it uses only open strings) */
  baseFret: number
  /** How to describe the shape to the player */
  kind: ChordShapeKind
}

/** 'open' — uses open strings near the nut; 'barre' — one finger bars a fret */
export type ChordShapeKind = 'open' | 'barre' | 'movable'

/** Full fretboard data matrix */
export type FretboardMatrix = StringData[]

/** Available scale types supported by the engine */
export type ScaleType =
  | 'major'
  | 'minor'
  | 'major pentatonic'
  | 'minor pentatonic'
  | 'blues'
  | 'dorian'
  | 'mixolydian'
  | 'harmonic minor'

/** Available chord types */
export type ChordType =
  | 'major'
  | 'minor'
  | 'diminished'
  | 'dominant seventh'
  | 'major seventh'
  | 'minor seventh'

/** One diatonic chord within a key, e.g. "ii" = D minor in the key of C major */
export interface DiatonicChord {
  /** Scale degree, 1-7 */
  degree: number
  /** Roman numeral label, e.g. "I", "ii", "vii°" */
  romanNumeral: string
  /** Root pitch class of this chord, e.g. "D" */
  root: string
  /** Chord quality/type */
  chordType: ChordType
}

/** Quality of the key used to derive diatonic chords */
export type KeyQuality = 'major' | 'minor'

/** One note in a playback sequence, with its exact fretboard position */
export interface PlaybackNote {
  noteName: NoteName
  midi: MidiNote
  /** String index this note is played on (0 = lowest string) */
  stringIndex: number
  /** Fret index this note is played on (0 = open string) */
  fretIndex: number
}

/**
 * One canonical scale "position" (a.k.a. box) — a compact, hand-span-sized
 * fret window that contains one full pass of the scale across all 6 strings.
 * Position 1 is anchored at the root; positions are numbered in the same
 * order guitarists traditionally learn them (the "5 pentatonic box" system
 * generalizes cleanly to any scale by using its actual note count).
 */
export interface ScalePosition {
  /** 1-based position number (Position 1 = anchored at the root) */
  index: number
  /** First fret of this position's window (inclusive) */
  startFret: number
  /** Last fret of this position's window (inclusive) */
  endFret: number
}

/** Mode of display: scale or chord */
export type DisplayMode = 'scale' | 'chord'

/** Engine query input */
export interface FretboardQuery {
  /** Root note pitch class, e.g. "C", "F#" */
  root: string
  /** Scale or chord type */
  type: ScaleType | ChordType
  /** Whether we're showing a scale or a chord */
  mode: DisplayMode
  /** Number of frets to display (default: 15) */
  fretCount?: number
}

/** Standard guitar tuning (low to high) */
export const STANDARD_TUNING: NoteName[] = ['E2', 'A2', 'D3', 'G3', 'B3', 'E4']

/** Standard 4-string bass guitar tuning (low to high) */
export const BASS_TUNING: NoteName[] = ['E1', 'A1', 'D2', 'G2']

/** Standard soprano/concert ukulele tuning — re-entrant high G (string order 4th→1st) */
export const UKULELE_TUNING: NoteName[] = ['G4', 'C4', 'E4', 'A4']

/** Fret markers at standard positions */
export const FRET_MARKERS = [3, 5, 7, 9, 12, 15, 17, 19, 21, 24]

/** Double dot markers (octave markers) */
export const DOUBLE_DOT_MARKERS = [12, 24]

/** Instruments supported by the trainer */
export type InstrumentId = 'guitar' | 'bass' | 'ukulele'

/** Static configuration for one instrument */
export interface InstrumentConfig {
  id: InstrumentId
  /** Open string notes, low-to-physical-order (matches the instrument's string 4/3/2/1 or 6..1 convention) */
  tuning: NoteName[]
  /** Sensible default number of frets to display for this instrument */
  defaultFretCount: number
  /**
   * Longest neck this instrument actually has — the fret slider's maximum.
   * Also keeps every reachable note inside the sampled range (C1–E6): a
   * ukulele stretched to 24 frets would climb past the highest sample and
   * fall back to the synthesized tone.
   */
  maxFretCount: number
}

/** Registry of all supported instruments and their tunings/defaults */
export const INSTRUMENTS: Record<InstrumentId, InstrumentConfig> = {
  guitar: { id: 'guitar', tuning: STANDARD_TUNING, defaultFretCount: 15, maxFretCount: 24 },
  bass: { id: 'bass', tuning: BASS_TUNING, defaultFretCount: 15, maxFretCount: 24 },
  ukulele: { id: 'ukulele', tuning: UKULELE_TUNING, defaultFretCount: 12, maxFretCount: 18 },
}

/** Order instruments should appear in UI selectors */
export const INSTRUMENT_ORDER: InstrumentId[] = ['guitar', 'bass', 'ukulele']
