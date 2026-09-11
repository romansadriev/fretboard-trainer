import React from 'react'
import type { Language } from '../i18n/language'
import { TRANSLATIONS } from '../i18n/strings'
import { renderRichText } from '../i18n/richText'

interface HelpModalProps {
  open: boolean
  onClose: () => void
  language: Language
}

/**
 * HelpModal — explains what each control does and how to actually practice
 * with the app, for someone who has never used a fretboard trainer before.
 * All copy comes from src/i18n/strings.ts so it renders in the active
 * language; `**bold**` markers in that copy are turned into <b> tags here.
 */
const HelpModal: React.FC<HelpModalProps> = ({ open, onClose, language }) => {
  if (!open) return null
  const t = TRANSLATIONS[language].help

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-gray-900 border border-gray-700 rounded-2xl shadow-2xl max-w-2xl w-full max-h-[85vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 bg-gray-900 border-b border-gray-700 px-6 py-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-white">{t.title}</h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-white text-2xl leading-none px-2"
            aria-label={t.closeAria}
          >
            ×
          </button>
        </div>

        <div className="px-6 py-5 space-y-6 text-sm text-gray-300 leading-relaxed">
          {t.sections.map((section, i) => (
            <section
              key={i}
              className={section.highlight ? 'bg-gray-800/60 border border-gray-700 rounded-xl p-4' : undefined}
            >
              <h3 className="text-white font-semibold mb-2">{section.heading}</h3>
              {section.body &&
                section.body
                  .split('\n\n')
                  .map((paragraph, j) => <p key={j} className={j > 0 ? 'mt-2' : undefined}>{renderRichText(paragraph)}</p>)}
              {section.items &&
                (section.highlight ? (
                  <ol className="list-decimal list-inside space-y-1.5">
                    {section.items.map((item, j) => (
                      <li key={j}>{renderRichText(item)}</li>
                    ))}
                  </ol>
                ) : (
                  <p className="space-y-0.5">
                    {section.items.map((item, j) => (
                      <React.Fragment key={j}>
                        {renderRichText(item)}
                        {j < section.items!.length - 1 && <br />}
                      </React.Fragment>
                    ))}
                  </p>
                ))}
            </section>
          ))}
        </div>
      </div>
    </div>
  )
}

export default HelpModal
