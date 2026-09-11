import type { InstrumentId } from '../engine/types'

const INSTRUMENT_STORAGE_KEY = 'gft_instrument_v1'

function isInstrumentId(value: string | null): value is InstrumentId {
  return value === 'guitar' || value === 'bass' || value === 'ukulele'
}

/** Reads the persisted instrument choice, or null if never chosen / unavailable. */
export function getStoredInstrument(): InstrumentId | null {
  try {
    const stored = localStorage.getItem(INSTRUMENT_STORAGE_KEY)
    return isInstrumentId(stored) ? stored : null
  } catch {
    return null
  }
}

/** Persists the user's instrument choice. */
export function storeInstrument(instrument: InstrumentId): void {
  try {
    localStorage.setItem(INSTRUMENT_STORAGE_KEY, instrument)
  } catch {
    // localStorage unavailable — selection just won't survive a reload
  }
}
