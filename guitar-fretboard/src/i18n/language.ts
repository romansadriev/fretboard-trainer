/**
 * Supported UI languages and persistence/detection helpers.
 */
export type Language = 'ru' | 'en'

export const LANGUAGES: Language[] = ['ru', 'en']

const LANGUAGE_STORAGE_KEY = 'gft_language_v1'

/** Best-effort detection of a sensible default language from the browser locale. */
function detectBrowserLanguage(): Language {
  try {
    const nav = typeof navigator !== 'undefined' ? navigator.language : ''
    return nav.toLowerCase().startsWith('ru') ? 'ru' : 'en'
  } catch {
    return 'ru'
  }
}

/** Reads the persisted language choice, or null if the user never chose one. */
export function getStoredLanguage(): Language | null {
  try {
    const stored = localStorage.getItem(LANGUAGE_STORAGE_KEY)
    return stored === 'ru' || stored === 'en' ? stored : null
  } catch {
    return null
  }
}

/** Persists the user's language choice. */
export function storeLanguage(language: Language): void {
  try {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, language)
  } catch {
    // localStorage unavailable — selection just won't survive a reload
  }
}

/** Resolves the initial language: stored choice, falling back to browser locale. */
export function getInitialLanguage(): Language {
  return getStoredLanguage() ?? detectBrowserLanguage()
}
