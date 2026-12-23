import type { LegalDocId } from '../../content/legal'
import './PrivacyConsent.css'

type PrivacyConsentProps = {
  checked: boolean
  onChange: (checked: boolean) => void
  onOpenDoc: (doc: LegalDocId) => void
  disabled?: boolean
}

export function PrivacyConsent({ checked, onChange, onOpenDoc, disabled }: PrivacyConsentProps) {
  return (
    <label className={`privacy-consent${checked ? ' privacy-consent--checked' : ''}`}>
      <input
        className="privacy-consent__input"
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span className="privacy-consent__box" aria-hidden="true" />
      <span className="privacy-consent__text">
        Я соглашаюсь с{' '}
        <button
          type="button"
          className="privacy-consent__link"
          onClick={(event) => {
            event.preventDefault()
            event.stopPropagation()
            onOpenDoc('privacy')
          }}
        >
          политикой конфиденциальности
        </button>
        {' '}и{' '}
        <button
          type="button"
          className="privacy-consent__link"
          onClick={(event) => {
            event.preventDefault()
            event.stopPropagation()
            onOpenDoc('terms')
          }}
        >
          пользовательским соглашением
        </button>
      </span>
    </label>
  )
}
