import { useModalOverlay } from '../hooks/useModalOverlay'
import './WelcomeBanner.css'

type WelcomeBannerProps = {
  clientName: string | null
  studioName: string
  onClose: () => void
}

export function WelcomeBanner({ clientName, studioName, onClose }: WelcomeBannerProps) {
  useModalOverlay(onClose, undefined, { swipeToClose: false })
  const firstName = clientName?.split(' ')[0]
  const greeting = firstName ? `${firstName}, добро пожаловать!` : 'Добро пожаловать!'

  return (
    <div className="welcome-banner lotos-modal" role="dialog" aria-modal="true" aria-labelledby="welcome-banner-title">
      <button
        type="button"
        className="welcome-banner__backdrop"
        aria-label="Закрыть приветствие"
        onClick={onClose}
      />
      <div className="welcome-banner__card">
        <div className="welcome-banner__glow" aria-hidden="true" />
        <p className="welcome-banner__eyebrow">Мой Lotos · {studioName}</p>
        <h2 id="welcome-banner-title" className="welcome-banner__title">{greeting}</h2>
        <p className="welcome-banner__text">
          Расписание, запись на занятия и абонемент — в одном спокойном кабинете студии.
        </p>
        <ul className="welcome-banner__tips">
          <li>Расписание — места и запись в пару касаний</li>
          <li>Кабинет — абонемент и ритм практики</li>
          <li>Записи — ближайшие и прошедшие занятия</li>
        </ul>
        <button type="button" className="lotos-btn lotos-btn--primary lotos-btn--stretched" onClick={onClose}>
          Начать
        </button>
      </div>
    </div>
  )
}
