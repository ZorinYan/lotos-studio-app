import { PRIVACY_CONSENT_VERSION } from '../content/legal'

const STORAGE_KEY = 'lotos_privacy_consent'

export function hasPrivacyConsent(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === PRIVACY_CONSENT_VERSION
  } catch {
    return false
  }
}

export function rememberPrivacyConsent(): void {
  try {
    localStorage.setItem(STORAGE_KEY, PRIVACY_CONSENT_VERSION)
  } catch {
    // private mode: согласие всё равно уходит на сервер вместе с запросом
  }
}

export function privacyConsentPayload() {
  return {
    privacy_consent: true,
    privacy_consent_version: PRIVACY_CONSENT_VERSION,
  }
}
