import type { RhythmPlan } from '../../types/home'
import './HomeRhythmPlan.css'

type HomeRhythmPlanProps = {
  plan: RhythmPlan
  onBook: () => void
  onOpenSchedule: () => void
  loading?: boolean
}

export function HomeRhythmPlan({
  plan,
  onBook,
  onOpenSchedule,
  loading = false,
}: HomeRhythmPlanProps) {
  const canBook = plan.slotsCount > 0

  return (
    <section className="home-rhythm lotos-card">
      <p className="home-rhythm__eyebrow">Ваш ритм</p>
      <h3 className="home-rhythm__title">{plan.message}</h3>
      {plan.detail && <p className="home-rhythm__detail">{plan.detail}</p>}
      {plan.serviceTitle && plan.staffName && (
        <p className="home-rhythm__meta">
          {plan.serviceTitle} · {plan.staffName}
        </p>
      )}
      <button
        type="button"
        className="lotos-btn lotos-btn--primary home-rhythm__btn"
        disabled={loading}
        onClick={canBook ? onBook : onOpenSchedule}
      >
        {loading ? 'Ищем…' : canBook ? 'Выбрать время' : 'Смотреть расписание'}
      </button>
    </section>
  )
}
