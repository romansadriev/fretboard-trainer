/**
 * Verification suite for the curated chord fingerings.
 *
 * The point of this file: the shapes in chordShapes.ts are written down by
 * hand (that's the only way to get real chords), so something has to prove
 * they're right. Every shape, for every root and chord type, is played
 * against the fretboard engine here and checked to be
 *   - made only of that chord's notes,
 *   - complete (nothing missing except an optional perfect fifth),
 *   - rooted in the bass (guitar),
 *   - and physically playable (≤ 4 fret span, sane finger assignments).
 *
 * A typo in the tables fails this suite instead of teaching someone a wrong
 * chord.
 */

import { describe, expect, it } from 'vitest'
import { applyChordShape, computeFretboard, getAllRoots, getChordShapes } from './FretboardEngine'
import { INSTRUMENTS } from './types'
import type { ChordShape, ChordType, InstrumentId } from './types'

const CHORD_TYPES: ChordType[] = [
  'major',
  'minor',
  'diminished',
  'dominant seventh',
  'major seventh',
  'minor seventh',
]

/** The chord's pitch classes (as chromas) and its root, taken from the engine itself. */
function chordChromas(root: string, type: ChordType, instrument: InstrumentId) {
  const tuning = INSTRUMENTS[instrument].tuning
  const matrix = computeFretboard({ root, type, mode: 'chord', fretCount: 12 }, tuning)

  const tones = new Set<number>()
  let rootChroma = -1
  for (const string of matrix) {
    for (const fret of string.frets) {
      if (!fret.isActive) continue
      tones.add(fret.midi % 12)
      if (fret.isRoot) rootChroma = fret.midi % 12
    }
  }
  return { tones, rootChroma }
}

/** The notes a shape actually sounds, one per played string. */
function soundedNotes(shape: ChordShape, root: string, type: ChordType, instrument: InstrumentId) {
  const tuning = INSTRUMENTS[instrument].tuning
  const raw = computeFretboard({ root, type, mode: 'chord', fretCount: 20 }, tuning)
  const played = applyChordShape(raw, shape)

  return played.flatMap((string) => {
    const fret = string.frets.find((f) => f.isActive)
    return fret ? [fret] : []
  })
}

describe.each<InstrumentId>(['guitar', 'ukulele'])('chord shapes: %s', (instrument) => {
  const stringCount = INSTRUMENTS[instrument].tuning.length

  it('offers at least one fingering for every root and chord type', () => {
    for (const type of CHORD_TYPES) {
      for (const root of getAllRoots()) {
        expect(getChordShapes(root, type, instrument).length).toBeGreaterThan(0)
      }
    }
  })

  it('every fingering sounds only notes that belong to the chord', () => {
    for (const type of CHORD_TYPES) {
      for (const root of getAllRoots()) {
        const { tones } = chordChromas(root, type, instrument)

        for (const shape of getChordShapes(root, type, instrument)) {
          for (const note of soundedNotes(shape, root, type, instrument)) {
            expect(
              tones.has(note.midi % 12),
              `${root} ${type} (${instrument}) shape ${shape.frets.join('-')} sounds ${note.pitchClass}, which is not in the chord`,
            ).toBe(true)
          }
        }
      }
    }
  })

  it('every fingering contains the root and the chord\'s defining notes', () => {
    for (const type of CHORD_TYPES) {
      for (const root of getAllRoots()) {
        const { tones, rootChroma } = chordChromas(root, type, instrument)
        // The perfect fifth is the one note a voicing may drop; everything
        // else (the third, the seventh, a diminished fifth) defines the chord.
        const required = new Set(
          [...tones].filter((chroma) => (chroma - rootChroma + 12) % 12 !== 7),
        )

        for (const shape of getChordShapes(root, type, instrument)) {
          const sounded = new Set(
            soundedNotes(shape, root, type, instrument).map((note) => note.midi % 12),
          )
          for (const chroma of required) {
            expect(
              sounded.has(chroma),
              `${root} ${type} (${instrument}) shape ${shape.frets.join('-')} is missing a required chord tone`,
            ).toBe(true)
          }
        }
      }
    }
  })

  it('every fingering is physically playable', () => {
    for (const type of CHORD_TYPES) {
      for (const root of getAllRoots()) {
        for (const shape of getChordShapes(root, type, instrument)) {
          const label = `${root} ${type} (${instrument}) shape ${shape.frets.join('-')}`

          expect(shape.frets, label).toHaveLength(stringCount)
          expect(shape.fingers, label).toHaveLength(stringCount)

          const sounded = shape.frets.filter((f): f is number => f !== null)
          expect(sounded.length, `${label} plays too few strings`).toBeGreaterThanOrEqual(3)

          const fretted = sounded.filter((f) => f > 0)
          for (const fret of fretted) {
            expect(fret, label).toBeGreaterThan(0)
            expect(fret, label).toBeLessThanOrEqual(16)
          }
          if (fretted.length > 0) {
            const span = Math.max(...fretted) - Math.min(...fretted)
            expect(span, `${label} needs a ${span}-fret stretch`).toBeLessThanOrEqual(4)
          }
        }
      }
    }
  })

  it('assigns a finger to every fretted string and none to open or muted ones', () => {
    for (const type of CHORD_TYPES) {
      for (const root of getAllRoots()) {
        for (const shape of getChordShapes(root, type, instrument)) {
          const label = `${root} ${type} (${instrument}) shape ${shape.frets.join('-')}`

          shape.frets.forEach((fret, i) => {
            const finger = shape.fingers[i]
            if (fret === null || fret === 0) {
              expect(finger, `${label}: string ${i} needs no finger`).toBeNull()
            } else {
              expect(finger, `${label}: string ${i} has no finger`).not.toBeNull()
              expect(finger, label).toBeGreaterThanOrEqual(1)
              expect(finger, label).toBeLessThanOrEqual(4)
            }
          })
        }
      }
    }
  })

  it('keeps every fingering on the instrument\'s neck', () => {
    // A ukulele shape at fret 13 is past the body — unreachable for the
    // beginner this app is for, and off the end of the drawn neck.
    const neckLength = INSTRUMENTS[instrument].defaultFretCount
    for (const type of CHORD_TYPES) {
      for (const root of getAllRoots()) {
        for (const shape of getChordShapes(root, type, instrument)) {
          const highest = Math.max(...shape.frets.filter((f): f is number => f !== null))
          expect(
            highest,
            `${root} ${type} (${instrument}) shape ${shape.frets.join('-')} reaches fret ${highest}, neck has ${neckLength}`,
          ).toBeLessThanOrEqual(neckLength)
        }
      }
    }
  })

  it("only calls a grip a barre when it really bars a fret", () => {
    // "Баррэ, 10 лад" was printed for the ukulele D shape moved up the neck,
    // which puts a single finger on its lowest fret and bars nothing.
    for (const type of CHORD_TYPES) {
      for (const root of getAllRoots()) {
        for (const shape of getChordShapes(root, type, instrument)) {
          if (shape.kind !== 'barre') continue
          const label = `${root} ${type} (${instrument}) shape ${shape.frets.join('-')}`
          expect(shape.frets, `${label} is called a barre but has an open string`).not.toContain(0)
          const onBaseFret = shape.frets.filter((f) => f === shape.baseFret).length
          expect(onBaseFret, `${label} bars only ${onBaseFret} string`).toBeGreaterThanOrEqual(2)
        }
      }
    }
  })

  it('lists fingerings from the nut upwards', () => {
    for (const type of CHORD_TYPES) {
      for (const root of getAllRoots()) {
        const shapes = getChordShapes(root, type, instrument)
        for (let i = 1; i < shapes.length; i++) {
          expect(shapes[i]!.baseFret).toBeGreaterThanOrEqual(shapes[i - 1]!.baseFret)
        }
      }
    }
  })
})

describe('chord shapes: guitar specifics', () => {
  it('puts the root in the bass of every guitar voicing', () => {
    for (const type of CHORD_TYPES) {
      for (const root of getAllRoots()) {
        const { rootChroma } = chordChromas(root, type, 'guitar')

        for (const shape of getChordShapes(root, type, 'guitar')) {
          const notes = soundedNotes(shape, root, type, 'guitar')
          const lowest = notes.reduce((a, b) => (a.midi <= b.midi ? a : b))
          expect(
            lowest.midi % 12,
            `${root} ${type} shape ${shape.frets.join('-')} has ${lowest.pitchClass} in the bass, not ${root}`,
          ).toBe(rootChroma)
        }
      }
    }
  })

  // The shapes every beginner actually learns first — spelled out so a
  // refactor can't quietly replace them with something "equivalent".
  it.each([
    ['C', 'major' as ChordType, [null, 3, 2, 0, 1, 0]],
    ['G', 'major' as ChordType, [3, 2, 0, 0, 0, 3]],
    ['D', 'major' as ChordType, [null, null, 0, 2, 3, 2]],
    ['E', 'major' as ChordType, [0, 2, 2, 1, 0, 0]],
    ['A', 'major' as ChordType, [null, 0, 2, 2, 2, 0]],
    ['F', 'major' as ChordType, [1, 3, 3, 2, 1, 1]],
    ['E', 'minor' as ChordType, [0, 2, 2, 0, 0, 0]],
    ['A', 'minor' as ChordType, [null, 0, 2, 2, 1, 0]],
    ['D', 'minor' as ChordType, [null, null, 0, 2, 3, 1]],
  ])('%s %s is the standard textbook grip', (root, type, expected) => {
    const first = getChordShapes(root as string, type, 'guitar')[0]!
    expect(first.frets).toEqual(expected)
  })

  // Open chords are held with the fingers nearest the nut, not with the ring
  // and little fingers a barre shape leaves free. The movable tables produce
  // the right FRETS at base fret 0, so this used to tell a beginner to play
  // open E with fingers 3 and 4 — the one instruction a teacher would correct
  // first.
  it.each([
    ['E', 'major' as ChordType, [null, 2, 3, 1, null, null]],
    ['A', 'major' as ChordType, [null, null, 1, 2, 3, null]],
    ['E', 'minor' as ChordType, [null, 2, 3, null, null, null]],
    ['A', 'minor' as ChordType, [null, null, 2, 3, 1, null]],
    ['E', 'dominant seventh' as ChordType, [null, 2, null, 1, null, null]],
    ['A', 'minor seventh' as ChordType, [null, null, 2, null, 1, null]],
  ])('%s %s is fingered the way it is taught at the nut', (root, type, expected) => {
    const first = getChordShapes(root as string, type, 'guitar')[0]!
    expect(first.kind).toBe('open')
    expect(first.fingers).toEqual(expected)
  })

  it('never asks for the little finger in a two-finger open chord', () => {
    for (const type of CHORD_TYPES) {
      for (const root of getAllRoots()) {
        for (const shape of getChordShapes(root, type, 'guitar')) {
          if (shape.kind !== 'open') continue
          const fingers = shape.fingers.filter((f): f is number => f !== null)
          expect(
            Math.max(...fingers),
            `${root} ${type} open shape ${shape.frets.join('-')} uses finger ${Math.max(...fingers)} for ${fingers.length} fretted string(s)`,
          ).toBeLessThanOrEqual(Math.max(fingers.length, 3))
        }
      }
    }
  })

  it('offers C major both near the nut and as a barre at the 3rd fret', () => {
    const shapes = getChordShapes('C', 'major', 'guitar')
    const baseFrets = shapes.map((s) => s.baseFret)
    expect(baseFrets).toContain(1) // open C, x32010
    expect(baseFrets).toContain(3) // A-shape barre
  })

  it('marks open shapes and barre shapes differently', () => {
    const [openC, barreC] = getChordShapes('C', 'major', 'guitar')
    expect(openC!.kind).toBe('open')
    expect(barreC!.kind).toBe('barre')
  })
})

describe('chord shapes: ukulele and bass', () => {
  it('uses the standard open C on ukulele', () => {
    expect(getChordShapes('C', 'major', 'ukulele')[0]!.frets).toEqual([0, 0, 0, 3])
  })

  it('offers no grips for bass — bassists play the chord tones instead', () => {
    expect(getChordShapes('C', 'major', 'bass')).toEqual([])
  })
})
