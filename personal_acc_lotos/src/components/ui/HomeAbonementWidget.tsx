import type { CabinetAbonement } from '../../types/cabinet'
import { parseAbonementStatus, pluralizeLessons } from '../../utils/format'
import './HomeAbonementWidget.css'
import { Chevron } from './Chevron'

type HomeAbonementWidgetProps = {
  abonement: CabinetAbonement | null
  onOpenCabinet: () => void
  /** Компактная полоска для главной (вариант A) */
  compact?: boolean
}

export function HomeAbonementWidget({
  abonement,
  onOpenCabinet,
  compact = false,
}: HomeAbonementWidgetProps) {
  if (!abonement) {
    return (
      <button
        type="button"
        className={`home-abonement lotos-card home-abonement--empty${compact ? ' home-abonement--compact' : ''}`}
        onClick={onOpenCabinet}
      >
        <div className="home-abonement__compact-main">
          <p className="home-abonement__eyebrow">Абонемент</p>
          <h3 className="home-abonement__title">Пока нет активного</h3>
        </div>
        <span className="home-abonement__chevron" aria-hidden="true"><Chevron /></span>
      </button>
    )
  }

  const status = parseAbonementStatus(abonement.status)
  const remaining = abonement.balanceRemaining

  if (compact) {
    return (
      <button
        type="button"
        className="home-abonement lotos-card home-abonement--compact"
        onClick={onOpenCabinet}
      >
        <div className="home-abonement__compact-main">
          <p className="home-abonement__eyebrow">Абонемент</p>
          <h3 className="home-abonement__title">{abonement.title}</h3>
          <p className="home-abonement__compact-meta">
            {remaining != null && (
              <span>
                Осталось {remaining} {pluralizeLessons(remaining)}
              </span>
            )}
            {remaining != null && abonement.expiry && <span aria-hidden="true"> · </span>}
            {abonement.expiry && <span>до {abonement.expiry}</span>}
            {remaining == null && !abonement.expiry && (
              <span className={`home-abonement__status home-abonement__status--${status.tone}`}>
                {status.label}
              </span>
            )}
          </p>
        </div>
        {remaining != null ? (
          <span className="home-abonement__compact-count" aria-hidden="true">
            {remaining}
          </span>
        ) : (
          <span className="home-abonement__chevron" aria-hidden="true"><Chevron /></span>
        )}
      </button>
    )
  }

  return (
    <button type="button" className="home-abonement lotos-card" onClick={onOpenCabinet}>
      <div className="home-abonement__header">
        <div className="home-abonement__info">
          <p className="home-abonement__eyebrow">Ваш абонемент</p>
          <h3 className="home-abonement__title">{abonement.title}</h3>
          <span className={`home-abonement__status home-abonement__status--${status.tone}`}>
            {status.label}
          </span>
        </div>
        {remaining != null && (
          <span className="home-abonement__compact-count" aria-label={`Осталось ${remaining}`}>
            {remaining}
          </span>
        )}
      </div>
      {abonement.expiry && (
        <p className="home-abonement__expiry">Действует до {abonement.expiry}</p>
      )}
    </button>
  )
}
