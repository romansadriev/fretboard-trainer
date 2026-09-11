/**
 * Display labels for scale/chord/instrument/key-quality names, per language.
 *
 * These are purely presentational — they map the engine's internal tonal.js-
 * compatible type strings (e.g. "minor pentatonic") to localized labels for
 * the UI. The internal strings themselves stay in English because they're
 * passed straight through to FretboardEngine/tonal.js.
 */
import type { ChordType, InstrumentId, KeyQuality, ScaleType } from '../engine/types'
import type { Language } from './language'

const SCALE_LABELS: Record<Language, Record<ScaleType, string>> = {
  ru: {
    major: 'Мажор',
    minor: 'Минор',
    'major pentatonic': 'Мажорная пентатоника',
    'minor pentatonic': 'Минорная пентатоника',
    blues: 'Блюз',
    dorian: 'Дорийский лад',
    mixolydian: 'Миксолидийский лад',
    'harmonic minor': 'Гармонический минор',
  },
  en: {
    major: 'Major',
    minor: 'Minor',
    'major pentatonic': 'Major Pentatonic',
    'minor pentatonic': 'Minor Pentatonic',
    blues: 'Blues',
    dorian: 'Dorian',
    mixolydian: 'Mixolydian',
    'harmonic minor': 'Harmonic Minor',
  },
}

const CHORD_LABELS: Record<Language, Record<ChordType, string>> = {
  ru: {
    major: 'Мажор',
    minor: 'Минор',
    diminished: 'Уменьшённый',
    'dominant seventh': 'Доминантсептаккорд',
    'major seventh': 'Мажорный септаккорд',
    'minor seventh': 'Минорный септаккорд',
  },
  en: {
    major: 'Major',
    minor: 'Minor',
    diminished: 'Diminished',
    'dominant seventh': 'Dominant 7th',
    'major seventh': 'Major 7th',
    'minor seventh': 'Minor 7th',
  },
}

export const INSTRUMENT_LABELS: Record<Language, Record<InstrumentId, string>> = {
  ru: {
    guitar: 'Гитара',
    bass: 'Бас-гитара',
    ukulele: 'Укулеле',
  },
  en: {
    guitar: 'Guitar',
    bass: 'Bass Guitar',
    ukulele: 'Ukulele',
  },
}

export const KEY_QUALITY_LABELS: Record<Language, Record<KeyQuality, string>> = {
  ru: { major: 'Мажор', minor: 'Минор' },
  en: { major: 'Major', minor: 'Minor' },
}

/** Looks up a localized label for a scale or chord type, falling back to the raw value. */
export function translateType(type: string, mode: 'scale' | 'chord', language: Language): string {
  const dict = mode === 'scale' ? SCALE_LABELS[language] : CHORD_LABELS[language]
  return (dict as Record<string, string>)[type] ?? type
}
