import { LotosMark } from './LotosMark'
import './LotosSplash.css'

type LotosSplashProps = {
  label?: string
}

export function LotosSplash({ label = 'Открываем кабинет' }: LotosSplashProps) {
  return (
    <div className="lotos-splash" role="status" aria-live="polite">
      <div className="lotos-splash__orb lotos-splash__orb--a" aria-hidden="true" />
      <div className="lotos-splash__orb lotos-splash__orb--b" aria-hidden="true" />
      <div className="lotos-splash__mark">
        <LotosMark size={86} />
      </div>
      <p className="lotos-splash__brand">Мой Lotos</p>
      <p className="lotos-splash__label">{label}</p>
      <div className="lotos-splash__bar" aria-hidden="true">
        <span />
      </div>
    </div>
  )
}
