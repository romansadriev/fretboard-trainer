import React from 'react'
import type { Language } from '../i18n/language'
import { TRANSLATIONS } from '../i18n/strings'

interface LanguagePickerProps {
  open: boolean
  language: Language
  onChoose: (language: Language) => void
}

/**
 * LanguagePicker — one-time modal shown on the very first launch (no stored
 * language preference yet) so the user picks RU/EN up front, the way an
 * installer would offer a language screen. The choice can always be changed
 * later via the RU/EN toggle in the header.
 */
const LanguagePicker: React.FC<LanguagePickerProps> = ({ open, language, onChoose }) => {
  if (!open) return null
  const t = TRANSLATIONS[language].languagePicker

  return (
    <div className="fixed inset-0 z-[60] bg-black/70 flex items-center justify-center p-4">
      <div className="bg-gray-900 border border-gray-700 rounded-2xl shadow-2xl max-w-sm w-full px-6 py-6 text-center">
        <h2 className="text-lg font-bold text-white mb-1">{t.title}</h2>
        <p className="text-sm text-gray-400 mb-5">{t.subtitle}</p>
        <div className="flex gap-3">
          <button
            onClick={() => onChoose('ru')}
            className="flex-1 py-3 rounded-lg text-sm font-semibold bg-gray-800 text-white hover:bg-sky-600 transition-colors border border-gray-700"
          >
            Русский
          </button>
          <button
            onClick={() => onChoose('en')}
            className="flex-1 py-3 rounded-lg text-sm font-semibold bg-gray-800 text-white hover:bg-sky-600 transition-colors border border-gray-700"
          >
            English
          </button>
        </div>
      </div>
    </div>
  )
}

export default LanguagePicker
