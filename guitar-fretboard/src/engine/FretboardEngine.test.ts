/**
 * Unit tests for FretboardEngine.ts
 *
 * Verifies:
 * 1. Correct note calculation for standard guitar tuning (E2, A2, D3, G3, B3, E4)
 * 2. Correct active fret detection for scales and chords
 * 3. Root note marking
 * 4. Edge cases (enharmonic equivalents, fret 0)
 */

import { describe, it, expect } from 'vitest'
import { Note } from '@tonaljs/tonal'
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
} from './FretboardEngine'
import { BASS_TUNING, INSTRUMENTS, INSTRUMENT_ORDER, STANDARD_TUNING, UKULELE_TUNING } from './types'
import type { FretboardQuery } from './types'

// ---------------------------------------------------------------------------
// Note calculation tests
// ---------------------------------------------------------------------------

describe('Note calculation for standard tuning', () => {
  it('should have the correct open string notes (fret 0)', () => {
    const matrix = computeFretboard({ root: 'C', type: 'major', mode: 'scale' })

    expect(matrix).toHaveLength(6) // 6 strings

    // Standard tuning: E2 A2 D3 G3 B3 E4 (low to high)
    const openNotes = matrix.map((s) => s.frets[0].noteName)
    expect(openNotes[0]).toBe('E2') // Low E
    expect(openNotes[1]).toBe('A2')
    expect(openNotes[2]).toBe('D3')
    expect(openNotes[3]).toBe('G3')
    expect(openNotes[4]).toBe('B3')
    expect(openNotes[5]).toBe('E4') // High E
  })

  it('should calculate correct note at fret 5 on low E string (A2)', () => {
    const matrix = computeFretboard({ root: 'C', type: 'major', mode: 'scale' })
    // Low E string (index 0), fret 5 → A2
    expect(matrix[0].frets[5].pitchClass).toBe('A')
    expect(matrix[0].frets[5].noteName).toBe('A2')
  })

  it('should calculate correct note at fret 2 on A string (B2)', () => {
    const matrix = computeFretboard({ root: 'C', type: 'major', mode: 'scale' })
    // A string (index 1), fret 2 → B2
    expect(matrix[1].frets[2].pitchClass).toBe('B')
    expect(matrix[1].frets[2].noteName).toBe('B2')
  })

  it('should calculate correct note at fret 3 on high E string (G4)', () => {
    const matrix = computeFretboard({ root: 'C', type: 'major', mode: 'scale' })
    // High E string (index 5), fret 3 → G4
    expect(matrix[5].frets[3].pitchClass).toBe('G')
  })

  it('should have correct fret count (0 to 15 inclusive = 16 frets)', () => {
    const matrix = computeFretboard({
      root: 'G',
      type: 'major',
      mode: 'scale',
      fretCount: 15,
    })
    // Each string should have 16 entries (fret 0 through 15)
    for (const string of matrix) {
      expect(string.frets).toHaveLength(16)
    }
  })

  it('should use custom fret count', () => {
    const matrix = computeFretboard({
      root: 'A',
      type: 'minor',
      mode: 'scale',
      fretCount: 12,
    })
    for (const string of matrix) {
      expect(string.frets).toHaveLength(13) // 0..12
    }
  })
})

// ---------------------------------------------------------------------------
// Scale detection tests
// ---------------------------------------------------------------------------

describe('Scale active note detection', () => {
  it('C major scale should mark C, D, E, F, G, A, B as active', () => {
    const matrix = computeFretboard({ root: 'C', type: 'major', mode: 'scale' })

    const cMajorNotes = new Set(['C', 'D', 'E', 'F', 'G', 'A', 'B'])

    // Check all frets on all strings
    for (const string of matrix) {
      for (const fret of string.frets) {
        if (cMajorNotes.has(fret.pitchClass)) {
          expect(fret.isActive).toBe(true)
        } else {
          expect(fret.isActive).toBe(false)
        }
      }
    }
  })

  it('A minor scale should mark A, B, C, D, E, F, G as active', () => {
    const matrix = computeFretboard({ root: 'A', type: 'minor', mode: 'scale' })

    const aMinorNotes = new Set(['A', 'B', 'C', 'D', 'E', 'F', 'G'])

    for (const string of matrix) {
      for (const fret of string.frets) {
        if (aMinorNotes.has(fret.pitchClass)) {
          expect(fret.isActive).toBe(true)
        } else {
          expect(fret.isActive).toBe(false)
        }
      }
    }
  })

  it('G minor pentatonic should mark G, A#, C, D, F as active', () => {
    const matrix = computeFretboard({
      root: 'G',
      type: 'minor pentatonic',
      mode: 'scale',
    })

    // G minor pentatonic: G, Bb(A#), C, D, F
    const gpentNotes = new Set(['G', 'A#', 'Bb', 'C', 'D', 'F'])

    for (const string of matrix) {
      for (const fret of string.frets) {
        if (gpentNotes.has(fret.pitchClass)) {
          expect(fret.isActive).toBe(true)
        }
      }
    }
  })

  it('E minor pentatonic should include notes from standard box pattern', () => {
    const matrix = computeFretboard({
      root: 'E',
      type: 'minor pentatonic',
      mode: 'scale',
    })

    // E pentatonic minor: E, G, A, B, D
    const epentNotes = new Set(['E', 'G', 'A', 'B', 'D'])

    for (const string of matrix) {
      for (const fret of string.frets) {
        if (epentNotes.has(fret.pitchClass)) {
          expect(fret.isActive).toBe(true)
        }
      }
    }
  })
})

// ---------------------------------------------------------------------------
// Root note marking tests
// ---------------------------------------------------------------------------

describe('Root note marking', () => {
  it('C major: all C notes should be marked as root', () => {
    const matrix = computeFretboard({ root: 'C', type: 'major', mode: 'scale' })

    for (const string of matrix) {
      for (const fret of string.frets) {
        if (fret.pitchClass === 'C') {
          expect(fret.isRoot).toBe(true)
        } else {
          expect(fret.isRoot).toBe(false)
        }
      }
    }
  })

  it('A minor: all A notes should be marked as root', () => {
    const matrix = computeFretboard({ root: 'A', type: 'minor', mode: 'scale' })

    for (const string of matrix) {
      for (const fret of string.frets) {
        if (fret.pitchClass === 'A') {
          expect(fret.isRoot).toBe(true)
        } else {
          expect(fret.isRoot).toBe(false)
        }
      }
    }
  })

  it('Low E string open note (E2) should be root for E minor', () => {
    const matrix = computeFretboard({ root: 'E', type: 'minor', mode: 'scale' })
    // String 0, fret 0 = E2 → should be root
    expect(matrix[0].frets[0].isRoot).toBe(true)
    expect(matrix[0].frets[0].isActive).toBe(true)
  })
})

// ---------------------------------------------------------------------------
// Chord detection tests
// ---------------------------------------------------------------------------

describe('Chord detection', () => {
  it('C major chord should mark C, E, G as active', () => {
    const matrix = computeFretboard({ root: 'C', type: 'major', mode: 'chord' })

    const cMajorChord = new Set(['C', 'E', 'G'])

    for (const string of matrix) {
      for (const fret of string.frets) {
        if (cMajorChord.has(fret.pitchClass)) {
          expect(fret.isActive).toBe(true)
        } else {
          expect(fret.isActive).toBe(false)
        }
      }
    }
  })

  it('A minor chord should mark A, C, E as active', () => {
    const matrix = computeFretboard({ root: 'A', type: 'minor', mode: 'chord' })

    const aMinorChord = new Set(['A', 'C', 'E'])

    for (const string of matrix) {
      for (const fret of string.frets) {
        if (aMinorChord.has(fret.pitchClass)) {
          expect(fret.isActive).toBe(true)
        } else {
          expect(fret.isActive).toBe(false)
        }
      }
    }
  })

  it('G dominant seventh chord should mark G, B, D, F as active', () => {
    const matrix = computeFretboard({
      root: 'G',
      type: 'dominant seventh',
      mode: 'chord',
    })

    const g7Chord = new Set(['G', 'B', 'D', 'F'])

    for (const string of matrix) {
      for (const fret of string.frets) {
        if (g7Chord.has(fret.pitchClass)) {
          expect(fret.isActive).toBe(true)
        }
      }
    }
  })
})

// ---------------------------------------------------------------------------
// Standard tuning constant tests
// ---------------------------------------------------------------------------

describe('Standard tuning', () => {
  it('STANDARD_TUNING should be [E2, A2, D3, G3, B3, E4]', () => {
    expect(STANDARD_TUNING).toEqual(['E2', 'A2', 'D3', 'G3', 'B3', 'E4'])
  })

  it('computeFretboard uses standard tuning by default', () => {
    const matrix = computeFretboard({ root: 'C', type: 'major', mode: 'scale' })
    expect(matrix[0].openNote).toBe('E2')
    expect(matrix[5].openNote).toBe('E4')
  })

  it('should accept custom tuning (drop D)', () => {
    const dropD = ['D2', 'A2', 'D3', 'G3', 'B3', 'E4']
    const matrix = computeFretboard(
      { root: 'D', type: 'major', mode: 'scale' },
      dropD,
    )
    expect(matrix[0].openNote).toBe('D2')
    expect(matrix[0].frets[0].pitchClass).toBe('D')
    expect(matrix[0].frets[0].isRoot).toBe(true)
  })
})

// ---------------------------------------------------------------------------
// Other instruments (bass guitar, ukulele)
// ---------------------------------------------------------------------------

describe('Bass guitar tuning', () => {
  it('BASS_TUNING should be [E1, A1, D2, G2]', () => {
    expect(BASS_TUNING).toEqual(['E1', 'A1', 'D2', 'G2'])
  })

  it('computeFretboard works with bass tuning (4 strings)', () => {
    const matrix = computeFretboard({ root: 'E', type: 'minor pentatonic', mode: 'scale' }, BASS_TUNING)
    expect(matrix).toHaveLength(4)
    expect(matrix[0].openNote).toBe('E1')
    expect(matrix[0].frets[0].isRoot).toBe(true)
    expect(matrix[0].frets[0].isActive).toBe(true)
  })

  it('INSTRUMENTS.bass matches BASS_TUNING', () => {
    expect(INSTRUMENTS.bass.tuning).toEqual(BASS_TUNING)
  })
})

describe('Ukulele tuning', () => {
  it('UKULELE_TUNING should be [G4, C4, E4, A4]', () => {
    expect(UKULELE_TUNING).toEqual(['G4', 'C4', 'E4', 'A4'])
  })

  it('computeFretboard works with ukulele tuning (4 strings)', () => {
    const matrix = computeFretboard({ root: 'C', type: 'major', mode: 'scale' }, UKULELE_TUNING)
    expect(matrix).toHaveLength(4)
    expect(matrix[1].openNote).toBe('C4')
    expect(matrix[1].frets[0].isRoot).toBe(true)
  })

  it('getScalePositions works with a 4-string tuning', () => {
    const positions = getScalePositions(
      { root: 'C', type: 'major', mode: 'scale' },
      UKULELE_TUNING,
    )
    expect(positions.length).toBe(7)
  })

  it('INSTRUMENTS.ukulele matches UKULELE_TUNING', () => {
    expect(INSTRUMENTS.ukulele.tuning).toEqual(UKULELE_TUNING)
  })
})

// ---------------------------------------------------------------------------
// Helper function tests
// ---------------------------------------------------------------------------

describe('Helper functions', () => {
  it('getAvailableScales should return 8 scales', () => {
    expect(getAvailableScales()).toHaveLength(8)
  })

  it('getAvailableChords should return 6 chords', () => {
    expect(getAvailableChords()).toHaveLength(6)
    expect(getAvailableChords()).toContain('diminished')
  })

  it('getAllRoots should return 12 chromatic roots', () => {
    expect(getAllRoots()).toHaveLength(12)
    expect(getAllRoots()).toContain('C')
    expect(getAllRoots()).toContain('F#')
  })

  it('getSelectionLabel should format correctly', () => {
    expect(
      getSelectionLabel({ root: 'C', type: 'major', mode: 'scale' }),
    ).toBe('C major scale')
    expect(
      getSelectionLabel({ root: 'A', type: 'minor', mode: 'chord' }),
    ).toBe('A minor chord')
  })
})

// ---------------------------------------------------------------------------
// Diatonic chords (all chords in a key) tests
// ---------------------------------------------------------------------------

describe('Diatonic chords', () => {
  it('C major key should produce the standard 7 diatonic triads', () => {
    const chords = getDiatonicChords('C', 'major')

    expect(chords).toHaveLength(7)
    expect(chords).toEqual([
      { degree: 1, romanNumeral: 'I', root: 'C', chordType: 'major' },
      { degree: 2, romanNumeral: 'ii', root: 'D', chordType: 'minor' },
      { degree: 3, romanNumeral: 'iii', root: 'E', chordType: 'minor' },
      { degree: 4, romanNumeral: 'IV', root: 'F', chordType: 'major' },
      { degree: 5, romanNumeral: 'V', root: 'G', chordType: 'major' },
      { degree: 6, romanNumeral: 'vi', root: 'A', chordType: 'minor' },
      { degree: 7, romanNumeral: 'vii°', root: 'B', chordType: 'diminished' },
    ])
  })

  it('A natural minor key should produce the standard 7 diatonic triads', () => {
    const chords = getDiatonicChords('A', 'minor')

    expect(chords).toHaveLength(7)
    expect(chords).toEqual([
      { degree: 1, romanNumeral: 'i', root: 'A', chordType: 'minor' },
      { degree: 2, romanNumeral: 'ii°', root: 'B', chordType: 'diminished' },
      { degree: 3, romanNumeral: 'III', root: 'C', chordType: 'major' },
      { degree: 4, romanNumeral: 'iv', root: 'D', chordType: 'minor' },
      { degree: 5, romanNumeral: 'v', root: 'E', chordType: 'minor' },
      { degree: 6, romanNumeral: 'VI', root: 'F', chordType: 'major' },
      { degree: 7, romanNumeral: 'VII', root: 'G', chordType: 'major' },
    ])
  })

  it('each diatonic chord should be playable by computeFretboard', () => {
    const chords = getDiatonicChords('G', 'major')
    for (const chord of chords) {
      const matrix = computeFretboard({
        root: chord.root,
        type: chord.chordType,
        mode: 'chord',
      })
      // At least one active note should exist somewhere on the fretboard
      const hasActiveNote = matrix.some((s) => s.frets.some((f) => f.isActive))
      expect(hasActiveNote).toBe(true)
    }
  })
})

// ---------------------------------------------------------------------------
// Ordered active notes (scale/chord playback) tests
// ---------------------------------------------------------------------------

describe('getOrderedActiveNotes', () => {
  it('returns notes sorted ascending by pitch with no duplicates', () => {
    const matrix = computeFretboard({
      root: 'E',
      type: 'minor pentatonic',
      mode: 'scale',
      fretCount: 12,
    })
    const notes = getOrderedActiveNotes(matrix)

    expect(notes.length).toBeGreaterThan(0)
    const noteNames = notes.map((n) => n.noteName)
    expect(new Set(noteNames).size).toBe(notes.length) // no duplicate pitches

    // Verify strictly ascending MIDI order
    for (let i = 1; i < notes.length; i++) {
      expect(notes[i]!.midi).toBeGreaterThan(notes[i - 1]!.midi)
    }

    // Lowest note should be the open low E string (root, fret 0)
    expect(notes[0]).toEqual({ noteName: 'E2', midi: 40, stringIndex: 0, fretIndex: 0 })
  })

  it('returns only chord tones for a chord query', () => {
    const matrix = computeFretboard({ root: 'C', type: 'major', mode: 'chord', fretCount: 12 })
    const notes = getOrderedActiveNotes(matrix)
    const pitchClasses = new Set(notes.map((n) => Note.pitchClass(n.noteName)))
    expect(pitchClasses).toEqual(new Set(['C', 'E', 'G']))
  })

  it('prefers the lowest-fret occurrence when a pitch exists on multiple strings', () => {
    // E minor pentatonic: G3 is reachable at fret 15 on the low E string,
    // but also as the OPEN G string (string index 3, fret 0) — the lower,
    // more natural position must win instead of exhausting the low E string.
    const matrix = computeFretboard({
      root: 'E',
      type: 'minor pentatonic',
      mode: 'scale',
      fretCount: 15,
    })
    const notes = getOrderedActiveNotes(matrix)
    const g3 = notes.find((n) => n.noteName === 'G3')
    expect(g3).toEqual({ noteName: 'G3', midi: 55, stringIndex: 3, fretIndex: 0 })
  })

  it('does not pile up most of the run on a single string', () => {
    // With the old "first string scanned wins" logic, the low E string
    // alone would claim 7 of the notes below fret 15. After preferring the
    // lowest fret, no single string should dominate the sequence like that.
    const matrix = computeFretboard({
      root: 'E',
      type: 'minor pentatonic',
      mode: 'scale',
      fretCount: 15,
    })
    const notes = getOrderedActiveNotes(matrix)
    const countsPerString = new Map<number, number>()
    for (const note of notes) {
      countsPerString.set(note.stringIndex, (countsPerString.get(note.stringIndex) ?? 0) + 1)
    }
    for (const count of countsPerString.values()) {
      expect(count).toBeLessThan(notes.length / 2)
    }
  })

  it('each entry points to a real active fret at that exact position', () => {
    const matrix = computeFretboard({ root: 'A', type: 'minor pentatonic', mode: 'scale', fretCount: 12 })
    const notes = getOrderedActiveNotes(matrix)
    for (const note of notes) {
      const fret = matrix[note.stringIndex]!.frets[note.fretIndex]!
      expect(fret.isActive).toBe(true)
      expect(fret.noteName).toBe(note.noteName)
      expect(fret.midi).toBe(note.midi)
    }
  })
})

// ---------------------------------------------------------------------------
// Canonical scale positions ("boxes") tests
// ---------------------------------------------------------------------------

describe('getScalePositions', () => {
  it('A minor pentatonic: Position 1 matches the textbook box (frets 5-8)', () => {
    const positions = getScalePositions({ root: 'A', type: 'minor pentatonic', mode: 'scale' })
    expect(positions).toHaveLength(5) // 5 notes per octave → 5 positions
    expect(positions[0]).toEqual({ index: 1, startFret: 5, endFret: 8 })
  })

  it("A minor pentatonic Position 1 reproduces the exact textbook fingering on every string", () => {
    // Reference shape (universally taught as "Box 1"):
    //   e|--5-----8--|   B|--5-----8--|   G|--5-----7--|
    //   D|--5-----7--|   A|--5-----7--|   E|--5-----8--|
    const matrix = computeFretboard(
      { root: 'A', type: 'minor pentatonic', mode: 'scale', fretCount: 24 },
    )
    const positions = getScalePositions({ root: 'A', type: 'minor pentatonic', mode: 'scale' })
    const filtered = applyPositionFilter(matrix, positions[0]!)
    const activeFretsPerString = filtered.map((s) => s.frets.filter((f) => f.isActive).map((f) => f.fretIndex))

    expect(activeFretsPerString).toEqual([
      [5, 8], // E (low)
      [5, 7], // A
      [5, 7], // D
      [5, 7], // G
      [5, 8], // B
      [5, 8], // e (high)
    ])
  })

  it('E minor pentatonic: Position 1 starts at the open string (fret 0)', () => {
    const positions = getScalePositions({ root: 'E', type: 'minor pentatonic', mode: 'scale' })
    expect(positions[0]!.startFret).toBe(0)
  })

  it('C major (7-note scale) produces 7 positions', () => {
    const positions = getScalePositions({ root: 'C', type: 'major', mode: 'scale' })
    expect(positions).toHaveLength(7)
    expect(positions[0]!.index).toBe(1)
    expect(positions[6]!.index).toBe(7)
  })

  it('blues scale uses the 5 pentatonic boxes, not one box per blues note', () => {
    // The blues scale is the minor pentatonic plus a passing ♭5, and that's
    // how it's taught: five boxes with the blue note living inside them.
    // Anchoring a box on the ♭5 too would wedge one-fret slivers between it
    // and the 5th.
    const positions = getScalePositions({ root: 'A', type: 'blues', mode: 'scale' })
    expect(positions).toHaveLength(5)
    expect(positions[0]).toEqual({ index: 1, startFret: 5, endFret: 8 })
  })

  it('boxes advance up the neck and overlap by less than a full box', () => {
    const positions = getScalePositions({ root: 'D', type: 'minor pentatonic', mode: 'scale' })
    for (let i = 1; i < positions.length; i++) {
      const previous = positions[i - 1]!
      const current = positions[i]!
      // Strictly ascending…
      expect(current.startFret).toBeGreaterThan(previous.startFret)
      // …and adjacent: the next box starts inside the previous one (boxes
      // share notes in real life) but never before it.
      expect(current.startFret).toBeLessThanOrEqual(previous.endFret)
    }
  })

  it('every box spans a hand, contains the root, and reaches every string', () => {
    for (const type of ['minor pentatonic', 'major', 'blues', 'harmonic minor'] as const) {
      for (const root of ['C', 'F#', 'A']) {
        const query = { root, type, mode: 'scale' as const, fretCount: 24 }
        for (const position of getScalePositions(query)) {
          const label = `${root} ${type} pos ${position.index}`
          const span = position.endFret - position.startFret
          expect(span, label).toBeGreaterThanOrEqual(3)
          expect(span, label).toBeLessThanOrEqual(4)

          const filtered = applyPositionFilter(computeFretboard(query), position)
          const stringsWithNotes = filtered.filter((s) => s.frets.some((f) => f.isActive))
          expect(stringsWithNotes.length, `${label} skips strings`).toBe(filtered.length)
          expect(
            filtered.some((s) => s.frets.some((f) => f.isActive && f.isRoot)),
            `${label} has no root`,
          ).toBe(true)
        }
      }
    }
  })

  // Chords deliberately don't use positions — they use the real fingerings
  // from getChordShapes(), verified in chordShapes.test.ts.
})

describe('applyPositionFilter', () => {
  it('clears isActive/isRoot for frets outside the position window', () => {
    const matrix = computeFretboard({ root: 'A', type: 'minor pentatonic', mode: 'scale', fretCount: 15 })
    const filtered = applyPositionFilter(matrix, { index: 1, startFret: 5, endFret: 8 })

    for (const string of filtered) {
      for (const fret of string.frets) {
        if (fret.fretIndex < 5 || fret.fretIndex > 8) {
          expect(fret.isActive).toBe(false)
          expect(fret.isRoot).toBe(false)
        }
      }
    }
    // Root (A) at fret 5 on the low E string must survive inside the window
    expect(filtered[0]!.frets[5]!.isRoot).toBe(true)
  })

  it('returns the matrix unchanged when position is null', () => {
    const matrix = computeFretboard({ root: 'A', type: 'minor pentatonic', mode: 'scale', fretCount: 12 })
    const filtered = applyPositionFilter(matrix, null)
    expect(filtered).toEqual(matrix)
  })
})

// ---------------------------------------------------------------------------
// Note spelling — one language for the buttons, the neck, and the samples
// ---------------------------------------------------------------------------

describe('note spelling', () => {
  const SHARP_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']

  it('labels the neck with the same names the root buttons offer', () => {
    // tonal spells black keys as flats ("Db"), which used to put a "Db" dot
    // under a button labelled "C#".
    for (const instrument of INSTRUMENT_ORDER) {
      const matrix = computeFretboard(
        { root: 'C', type: 'major', mode: 'scale', fretCount: 24 },
        INSTRUMENTS[instrument].tuning,
      )
      for (const string of matrix) {
        for (const fret of string.frets) {
          expect(SHARP_NAMES, `fret ${fret.fretIndex}`).toContain(fret.pitchClass)
          expect(fret.noteName.startsWith(fret.pitchClass)).toBe(true)
        }
      }
    }
    expect(getAllRoots()).toEqual(SHARP_NAMES)
  })

  it('names the notes of a scale/chord exactly as they appear on the neck', () => {
    for (const root of getAllRoots()) {
      for (const [type, mode] of [
        ...getAvailableScales().map((t) => [t, 'scale'] as const),
        ...getAvailableChords().map((t) => [t, 'chord'] as const),
      ]) {
        const query = { root, type, mode, fretCount: 12 } as FretboardQuery
        const onNeck = new Set(
          computeFretboard(query).flatMap((s) =>
            s.frets.filter((f) => f.isActive).map((f) => f.pitchClass),
          ),
        )
        for (const tone of getToneNames(query)) {
          expect(onNeck, `${root} ${type}: "${tone}" is listed but not on the neck`).toContain(tone)
        }
      }
    }
  })

  it('names every reachable note so it matches a sound sample', () => {
    // public/sounds holds C1.wav … E6.wav, sharps written as "Cs3.wav", and
    // AudioPlayer just swaps "#" for "s". A flat-spelled note like "Db3" finds
    // no file and silently falls back to the synthesized tone, so every note
    // the neck can produce has to be sharp-spelled and inside that range.
    const SAMPLE_FILENAME = /^[A-G]#?\d$/
    const lowest = Note.midi('C1')!
    const highest = Note.midi('E6')!

    for (const instrument of INSTRUMENT_ORDER) {
      // Checked at the longest neck the fret slider allows, not the default
      const matrix = computeFretboard(
        { root: 'C', type: 'major', mode: 'scale', fretCount: INSTRUMENTS[instrument].maxFretCount },
        INSTRUMENTS[instrument].tuning,
      )
      for (const string of matrix) {
        for (const fret of string.frets) {
          expect(fret.noteName, `${instrument}: "${fret.noteName}" has no matching sample file`).toMatch(
            SAMPLE_FILENAME,
          )
          expect(fret.midi, `${instrument}: ${fret.noteName} is outside the sampled range`)
            .toBeGreaterThanOrEqual(lowest)
          expect(fret.midi, `${instrument}: ${fret.noteName} is outside the sampled range`)
            .toBeLessThanOrEqual(highest)
        }
      }
    }
  })
})

// ---------------------------------------------------------------------------
// Regressions
// ---------------------------------------------------------------------------

describe('diatonic chord roots are spelled the way the app spells everything', () => {
  it('names every degree of every key with a root the UI actually offers', () => {
    // The key of C minor used to produce "Eb", "Ab" and "Bb", and D# major
    // produced "F##" — none of which match a root button, so nothing lit up,
    // and the chord caption read "F## minor" above a note list of "G, A#, D".
    const roots = new Set(getAllRoots())
    for (const key of getAllRoots()) {
      for (const quality of ['major', 'minor'] as const) {
        for (const chord of getDiatonicChords(key, quality)) {
          expect(
            roots.has(chord.root),
            `${key} ${quality}: ${chord.romanNumeral} is spelled "${chord.root}"`,
          ).toBe(true)
        }
      }
    }
  })

  it('still names the right pitches, only spelled with sharps', () => {
    expect(getDiatonicChords('C', 'minor').map((c) => c.root)).toEqual([
      'C', 'D', 'D#', 'F', 'G', 'G#', 'A#',
    ])
    expect(getDiatonicChords('C', 'major').map((c) => c.root)).toEqual([
      'C', 'D', 'E', 'F', 'G', 'A', 'B',
    ])
  })

  it('agrees with the notes the caption spells out for that chord', () => {
    for (const chord of getDiatonicChords('D#', 'major')) {
      const [firstTone] = getToneNames({ root: chord.root, type: chord.chordType, mode: 'chord' })
      expect(firstTone, `${chord.romanNumeral} of D# major`).toBe(chord.root)
    }
  })
})

describe('scale positions fit the instrument they are drawn on', () => {
  it('anchors ukulele boxes on its lowest string, not on the re-entrant G', () => {
    // A ukulele's 4th string (G4) is pitched ABOVE its 3rd (C4). Scanning the
    // first row of the matrix put every box of C minor five frets up the neck
    // while the root sat on the open C string.
    const positions = getScalePositions(
      { root: 'C', type: 'minor', mode: 'scale' },
      UKULELE_TUNING,
      INSTRUMENTS.ukulele.maxFretCount,
    )
    expect(positions[0]!.startFret).toBe(0)
  })

  it('never places a box past the end of the neck', () => {
    for (const instrument of INSTRUMENT_ORDER) {
      const { tuning, maxFretCount } = INSTRUMENTS[instrument]
      for (const type of getAvailableScales()) {
        for (const root of getAllRoots()) {
          const positions = getScalePositions(
            { root, type: type as FretboardQuery['type'], mode: 'scale' },
            tuning,
            maxFretCount,
          )
          for (const position of positions) {
            expect(
              position.endFret,
              `${instrument} ${root} ${type} position ${position.index}`,
            ).toBeLessThanOrEqual(maxFretCount)
            expect(position.startFret).toBeGreaterThanOrEqual(0)
          }
        }
      }
    }
  })

  it('keeps the textbook guitar boxes unchanged', () => {
    const positions = getScalePositions({ root: 'A', type: 'minor pentatonic', mode: 'scale' })
    expect(positions[0]).toEqual({ index: 1, startFret: 5, endFret: 8 })
  })
})
