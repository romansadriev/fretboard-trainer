import type { DisplayMode, ScalePosition } from '../engine/types'
import type { Language } from './language'
import type { UIStrings } from './strings'
import { translateType } from './labels'

/**
 * Builds the human-readable "what's on the neck right now" caption (e.g.
 * "Аккорд: E доминантсептаккорд — позиция 1"), localized to the active
 * language. Kept in one place so the Chords and Scales screens format it
 * identically.
 */
export function formatSelectionLabel(
  t: UIStrings['controlPanel'],
  modeLabel: string,
  root: string,
  type: string,
  mode: DisplayMode,
  language: Language,
  selectedPosition: ScalePosition | null,
): string {
  const label = t.selectionLabel(modeLabel, root, translateType(type, mode, language))
  return selectedPosition ? label + t.selectionPositionSuffix(selectedPosition.index) : label
}
