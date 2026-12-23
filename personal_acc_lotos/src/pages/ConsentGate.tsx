import { useState } from 'react'
import type { LegalDocId } from '../content/legal'
import { PrivacyConsent } from '../components/ui/PrivacyConsent'
import { rememberPrivacyConsent } from '../utils/privacyConsent'
import { LegalDocumentPage } from './LegalDocumentPage'
import './AuthPage.css'
import './ConsentGate.css'

type ConsentGateProps = {
  onAccepted: () => void
}

export function ConsentGate({ onAccepted }: ConsentGateProps) {
  const [privacyAccepted, setPrivacyAccepted] = useState(false)
  const [legalDoc, setLegalDoc] = useState<LegalDocId | null>(null)

  if (legalDoc) {
    return <LegalDocumentPage doc={legalDoc} onBack={() => setLegalDoc(null)} />
  }

  return (
    <div className="auth-page consent-gate">
      <div className="auth-page__hero lotos-reveal">
        <p className="auth-page__brand">Мой Lotos</p>
        <h1 className="auth-page__title">Перед началом</h1>
        <p className="auth-page__subtitle">
          Приложение обрабатывает номер телефона, данные записей и абонемента. Сначала нужно согласие с документами студии.
        </p>
      </div>

      <form
        className="auth-page__card lotos-card lotos-reveal"
        onSubmit={(event) => {
          event.preventDefault()
          if (!privacyAccepted) return
          rememberPrivacyConsent()
          onAccepted()
        }}
      >
        <h2 className="auth-page__section-title">Документы студии</h2>
        <p className="auth-page__hint">
          Отметьте согласие, чтобы открыть кабинет, расписание и запись.
        </p>
        <PrivacyConsent
          checked={privacyAccepted}
          onChange={setPrivacyAccepted}
          onOpenDoc={setLegalDoc}
        />
        <button
          type="submit"
          className="lotos-btn lotos-btn--primary lotos-btn--stretched"
          disabled={!privacyAccepted}
        >
          Продолжить
        </button>
      </form>
    </div>
  )
}
