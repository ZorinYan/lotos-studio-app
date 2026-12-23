import type { HomeForYou as HomeForYouData } from '../../types/home'
import type { ScheduleClass } from '../../types/schedule'
import { ScheduleClassCard } from './ScheduleClassCard'
import './HomeForYou.css'

type HomeForYouProps = {
  data: HomeForYouData | null | undefined
  onSelectClass: (item: ScheduleClass) => void
  onOpenSchedule: () => void
}

export function HomeForYou({ data, onSelectClass, onOpenSchedule }: HomeForYouProps) {
  const classes = data?.classes ?? []
  const title = data?.title || 'Для вас'
  const subtitle = data?.subtitle || 'Ближайшие свободные'
  const missing = !data

  return (
    <section className="home-for-you" aria-label={title}>
      <div className="home-for-you__head">
        <div>
          <h3 className="lotos-section-title home-for-you__title">{title}</h3>
          <p className="home-for-you__subtitle">{subtitle}</p>
        </div>
        <button type="button" className="home-for-you__link" onClick={onOpenSchedule}>
          Расписание
        </button>
      </div>

      {missing || classes.length === 0 ? (
        <div className="home-for-you__empty lotos-card">
          <p className="home-for-you__empty-title">
            {missing ? 'Подберём ближайшие занятия' : 'Свободных слотов сейчас нет'}
          </p>
          <p className="home-for-you__empty-text">
            Откройте расписание и выберите удобное время.
          </p>
          <button
            type="button"
            className="lotos-btn lotos-btn--primary lotos-btn--stretched"
            onClick={onOpenSchedule}
          >
            Смотреть расписание
          </button>
        </div>
      ) : (
        <div className="home-for-you__list">
          {classes.map((item) => (
            <ScheduleClassCard
              key={item.id}
              item={item}
              showDate
              onClick={() => onSelectClass(item)}
            />
          ))}
        </div>
      )}
    </section>
  )
}
