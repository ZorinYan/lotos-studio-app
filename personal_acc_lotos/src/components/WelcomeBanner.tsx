import {
  Icon24CalendarOutline,
  Icon24List,
  Icon24UserCircleOutline,
} from '@vkontakte/icons'
import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { dismissSheetSafely, useModalOverlay } from '../hooks/useModalOverlay'
import { tapSelection, tapSuccess } from '../vkBridge'
import { LotosLogo3D } from './ui/LotosLogo3D'
import './WelcomeBanner.css'

type WelcomeBannerProps = {
  clientName: string | null
  onClose: () => void
}

const LEAVE_MS = 460
const SPARKS = Array.from({ length: 12 }, (_, i) => i * 30)

const TIPS: { icon: ReactNode; title: string; text: string }[] = [
  { icon: <Icon24CalendarOutline />, title: 'Расписание', text: 'Свободные места и запись в пару касаний' },
  { icon: <Icon24UserCircleOutline />, title: 'Кабинет', text: 'Абонемент и ваш ритм практики' },
  { icon: <Icon24List />, title: 'Записи', text: 'Ближайшие и прошедшие занятия' },
]

export function WelcomeBanner({ clientName, onClose }: WelcomeBannerProps) {
  const [leaving, setLeaving] = useState(false)
  const leavingRef = useRef(false)

  const close = useCallback(() => {
    if (leavingRef.current) return
    leavingRef.current = true
    tapSelection()
    setLeaving(true)
    window.setTimeout(() => dismissSheetSafely(onClose), LEAVE_MS)
  }, [onClose])

  useModalOverlay(close, undefined, { swipeToClose: false })

  useEffect(() => {
    const timer = window.setTimeout(tapSuccess, 700)
    return () => window.clearTimeout(timer)
  }, [])

  const firstName = clientName?.trim().split(/\s+/)[0]

  return (
    <div
      className={`welcome lotos-modal${leaving ? ' welcome--leaving' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="welcome-title"
    >
      <button type="button" className="welcome__backdrop" aria-label="Закрыть приветствие" onClick={close} />

      <div className="welcome__card">
        <span className="welcome__border" aria-hidden="true" />
        <span className="welcome__aurora welcome__aurora--a" aria-hidden="true" />
        <span className="welcome__aurora welcome__aurora--b" aria-hidden="true" />

        <div className="welcome__hero" aria-hidden="true">
          <span className="li-glow welcome__glow" />
          <span className="li-burst welcome__burst" />
          <div className="welcome__sparks">
            {SPARKS.map((angle, i) => (
              <span key={angle} style={{ '--a': `${angle}deg`, '--i': i } as CSSProperties} />
            ))}
          </div>
          <LotosLogo3D className="welcome__logo" />
        </div>

        <p className="welcome__eyebrow">Студия танцев и растяжки «Лотос»</p>

        <h2
          id="welcome-title"
          className="welcome__title"
          aria-label={firstName ? `${firstName}, добро пожаловать!` : 'Добро пожаловать!'}
        >
          {firstName ? (
            <span className="welcome__name" aria-hidden="true">
              {[...`${firstName},`].map((char, i) => (
                <span key={i} style={{ '--i': i } as CSSProperties}>
                  {char}
                </span>
              ))}
            </span>
          ) : null}
          <span
            className="welcome__hello"
            aria-hidden="true"
            style={{ '--d': firstName ? `${0.86 + firstName.length * 0.04}s` : '0.86s' } as CSSProperties}
          >
            {firstName ? 'добро пожаловать!' : 'Добро пожаловать!'}
          </span>
        </h2>

        <p className="welcome__text">
          Всё для вашей практики — в одном красивом и спокойном кабинете
        </p>

        <ul className="welcome__tips">
          {TIPS.map((tip, i) => (
            <li key={tip.title} style={{ '--i': i } as CSSProperties}>
              <span className="welcome__tip-icon" aria-hidden="true">
                {tip.icon}
              </span>
              <span className="welcome__tip-copy">
                <strong>{tip.title}</strong>
                <span>{tip.text}</span>
              </span>
            </li>
          ))}
        </ul>

        <button type="button" className="welcome__cta" onClick={close}>
          <span>Начать</span>
          <i aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}
