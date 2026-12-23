import type { CSSProperties } from 'react'
import { LotosLoadHint } from '../LotosLoadHint'
import './Skeleton.css'

function Bone({ className = '', style }: { className?: string; style?: CSSProperties }) {
  return <div className={`lotos-skeleton ${className}`} style={style} />
}

export function HomePageSkeleton() {
  return (
    <div className="lotos-skeleton-block">
      <LotosLoadHint label="Собираем главную" />
      <div className="lotos-skeleton-stack" aria-hidden="true">
        <Bone className="lotos-skeleton--card home-skeleton__card--tall" />
        <Bone className="lotos-skeleton--card home-skeleton__card" style={{ height: 72 }} />
        <Bone className="lotos-skeleton--card home-skeleton__card" style={{ height: 96 }} />
        <Bone className="lotos-skeleton--card schedule-skeleton__card" />
        <Bone className="lotos-skeleton--card schedule-skeleton__card" />
      </div>
    </div>
  )
}

export function SchedulePageSkeleton() {
  return (
    <div className="lotos-skeleton-block">
      <LotosLoadHint label="Загружаем расписание" />
      <div className="lotos-skeleton-stack" aria-hidden="true">
        <div className="schedule-skeleton__chip-row">
          {Array.from({ length: 5 }).map((_, index) => (
            <Bone key={index} className="schedule-skeleton__chip" />
          ))}
        </div>
        {Array.from({ length: 4 }).map((_, index) => (
          <Bone key={index} className="lotos-skeleton--card schedule-skeleton__card" />
        ))}
      </div>
    </div>
  )
}

export function CabinetPageSkeleton() {
  return (
    <div className="lotos-skeleton-block">
      <div className="cabinet-skeleton__hint">
        <LotosLoadHint label="Открываем кабинет" />
      </div>
      <div className="lotos-skeleton-stack" aria-hidden="true">
        <Bone className="cabinet-skeleton__hero" />
        <div className="cabinet-skeleton__stat-row">
          <Bone className="lotos-skeleton--card cabinet-skeleton__stat" />
          <Bone className="lotos-skeleton--card cabinet-skeleton__stat" />
        </div>
        <Bone className="lotos-skeleton--card cabinet-skeleton__chart" />
        <Bone className="lotos-skeleton--card home-skeleton__card" />
        <Bone className="lotos-skeleton--card home-skeleton__card" />
      </div>
    </div>
  )
}

export function RecordsPageSkeleton() {
  return (
    <div className="lotos-skeleton-block">
      <LotosLoadHint label="Загружаем записи" />
      <div className="lotos-skeleton-stack" aria-hidden="true">
        {Array.from({ length: 4 }).map((_, index) => (
          <Bone key={index} className="lotos-skeleton--card schedule-skeleton__card" />
        ))}
      </div>
    </div>
  )
}

export function SettingsPageSkeleton() {
  return (
    <div className="lotos-skeleton-block">
      <LotosLoadHint label="Загружаем настройки" />
      <div className="lotos-skeleton-stack" aria-hidden="true">
        <Bone style={{ width: 180, height: 14 }} />
        <Bone className="lotos-skeleton--card settings-skeleton__section" />
        <Bone className="lotos-skeleton--card settings-skeleton__section" />
        <Bone className="lotos-skeleton--card settings-skeleton__section" />
        <Bone className="lotos-skeleton--card settings-skeleton__section--tall" />
        <Bone className="lotos-skeleton--card settings-skeleton__section--tall" />
        <Bone style={{ width: '100%', height: 44, borderRadius: 999 }} />
      </div>
    </div>
  )
}

export function StaffHomePageSkeleton() {
  return (
    <div className="lotos-skeleton-block staff-home-skeleton">
      <LotosLoadHint label="Загружаем кабинет" />
      <div className="lotos-skeleton-stack" aria-hidden="true">
        <Bone className="lotos-skeleton--card home-skeleton__card--tall" />
        <Bone className="lotos-skeleton--card settings-skeleton__section" />
        <Bone className="lotos-skeleton--card settings-skeleton__section" />
        <Bone className="lotos-skeleton--card settings-skeleton__section" />
      </div>
    </div>
  )
}
