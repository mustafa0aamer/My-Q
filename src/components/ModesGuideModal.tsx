import React from 'react'
import { X } from 'lucide-react'
import { MODES_DOCUMENTATION } from '../core/modesMeta'
import { SCHEDULING_MODES, type SchedulingMode } from '../core/types'
import type { Language, TranslationDict } from '../i18n/translations'
import { BidiText } from '../utils/bidi'
import type { TextDir } from '../utils/bidiCore'

interface ModesGuideModalProps {
  open: boolean
  activeMode: SchedulingMode
  lang: Language
  uiDir: TextDir
  t: TranslationDict
  onClose: () => void
  onSelectMode: (mode: SchedulingMode) => void
}

export const ModesGuideModal: React.FC<ModesGuideModalProps> = ({
  open,
  activeMode,
  lang,
  uiDir,
  t,
  onClose,
  onSelectMode,
}) => {
  if (!open) return null

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modes-guide-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="modal-dialog">
        <div className="modal-header">
          <h2 id="modes-guide-title">{t.guideTitle}</h2>
          <button
            id="close-modes-guide-btn"
            type="button"
            className="btn btn-ghost btn-icon-only"
            onClick={onClose}
            title={t.closeModal}
          >
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          <p
            style={{
              margin: 0,
              fontSize: '0.86rem',
              color: 'var(--text-secondary)',
            }}
          >
            <BidiText as="span" text={t.guideIntro} fallbackDir={uiDir} />
          </p>

          {SCHEDULING_MODES.map((modeKey) => {
            const doc = MODES_DOCUMENTATION[modeKey]
            const copy = doc[lang]
            const isSelected = activeMode === modeKey

            return (
              <section key={modeKey} className="guide-mode-section">
                <div className="guide-mode-head">
                  <div>
                    <h3>
                      <BidiText as="span" text={copy.name} fallbackDir={uiDir} />
                    </h3>
                    <div
                      className="ltr-num"
                      style={{
                        fontSize: '0.75rem',
                        color: 'var(--text-muted)',
                        marginBlockStart: '0.12rem',
                      }}
                    >
                      {doc.acronymExpansion}
                    </div>
                  </div>

                  <button
                    type="button"
                    className={`btn ${isSelected ? 'btn-primary' : ''}`}
                    onClick={() => {
                      onSelectMode(modeKey)
                      onClose()
                    }}
                  >
                    {copy.shortLabel}
                  </button>
                </div>

                <div className="formula-block">{doc.formula}</div>

                <div className="guide-grid">
                  <div className="guide-row">
                    <strong>{t.guideHowItWorks}: </strong>
                    <BidiText
                      as="span"
                      text={copy.howItWorks}
                      fallbackDir={uiDir}
                    />
                  </div>
                  <div className="guide-row">
                    <strong>{t.guideBestFor}: </strong>
                    <BidiText
                      as="span"
                      text={copy.bestFor}
                      fallbackDir={uiDir}
                    />
                  </div>
                  <div className="guide-row">
                    <strong>{t.guideTradeOff}: </strong>
                    <BidiText
                      as="span"
                      text={copy.tradeOff}
                      fallbackDir={uiDir}
                    />
                  </div>
                  <div className="guide-row">
                    <strong>{t.guideDefaults}: </strong>
                    <BidiText
                      as="span"
                      text={copy.defaultsBehavior}
                      fallbackDir={uiDir}
                    />
                  </div>
                </div>
              </section>
            )
          })}
        </div>
      </div>
    </div>
  )
}
