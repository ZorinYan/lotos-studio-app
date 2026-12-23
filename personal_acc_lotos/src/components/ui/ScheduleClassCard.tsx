import type { ScheduleClass } from '../../types/schedule'
import { pluralizeSpots } from '../../utils/format'
import './ScheduleClassCard.css'
import { Chevron } from './Chevron'

type ScheduleClassCardProps = {
  item: ScheduleClass
  onClick: () => void
  showDate?: boolean
}

export function ScheduleClassCard({ item, onClick, showDate = false }: ScheduleClassCardProps) {
  const spotsText = item.isFull
    ? 'Нет мест'
    : item.freeSpots != null && item.capacity > 0
      ? `${item.freeSpots} ${pluralizeSpots(item.freeSpots)} свободно`
      : 'Есть места'

  return (
    <article
      className={`schedule-card${item.isFull ? ' schedule-card--full' : ''}`}
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          onClick()
        }
      }}
    >
      <div className="schedule-card__time-col">
        {showDate && item.dateLabel && (
          <span className="schedule-card__date">{item.dateLabel}</span>
        )}
        <span className="schedule-card__time">{item.time}</span>
        {item.durationMinutes != null && item.durationMinutes > 0 && (
          <span className="schedule-card__duration">{item.durationMinutes} мин</span>
        )}
      </div>

      <div className="schedule-card__body">
        <h3 className="schedule-card__title">{item.serviceTitle}</h3>
        <p className="schedule-card__trainer">{item.trainer}</p>
        <span
          className={`schedule-card__spots schedule-card__spots--${
            item.isFull ? 'full' : 'free'
          }`}
        >
          {spotsText}
        </span>
      </div>

      <span className="schedule-card__arrow" aria-hidden="true"><Chevron /></span>
    </article>
  )
}
