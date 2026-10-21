import { Snackbar } from '@vkontakte/vkui'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { fetchSchedule, fetchScheduleFilters } from '../api/schedule'
import { ApiError } from '../api/client'
import {
  getPageCache,
  invalidateUserPageCaches,
  scheduleCacheKey,
  setPageCache,
} from '../api/pageCache'
import { AppHeader } from '../components/AppHeader'
import { PullToRefresh } from '../components/ui/PullToRefresh'
import { ScheduleClassCard } from '../components/ui/ScheduleClassCard'
import { ScheduleClassModal } from '../components/ui/ScheduleClassModal'
import { SchedulePageSkeleton } from '../components/ui/skeletons/PageSkeletons'
import type { ScheduleClass, ScheduleData, ScheduleFilterOptions } from '../types/schedule'
import { localTodayIso } from '../utils/format'
import './SchedulePage.css'

type SchedulePageProps = {
  vkUserId: number
  studioName: string
  guestMode?: boolean
  authenticated?: boolean
  favoriteTrainerId?: number | null
  onBack?: () => void
  onAuthenticated?: () => void
}

function serviceFilterKey(id: number | null, title: string) {
  return id != null ? `id:${id}` : `title:${title.toLowerCase()}`
}

export function SchedulePage({
  vkUserId,
  studioName,
  guestMode = false,
  authenticated = true,
  favoriteTrainerId = null,
  onBack,
  onAuthenticated,
}: SchedulePageProps) {
  const initialDate = localTodayIso()
  const initialSchedule = getPageCache<ScheduleData>(scheduleCacheKey(initialDate))
  const initialFilters = getPageCache<ScheduleFilterOptions>('schedule-filters')

  const [selectedDate, setSelectedDate] = useState(initialDate)
  const [data, setData] = useState<ScheduleData | null>(initialSchedule)
  const [filterOptions, setFilterOptions] = useState<ScheduleFilterOptions | null>(initialFilters)
  const [trainerId, setTrainerId] = useState<number | null>(null)
  const [serviceKey, setServiceKey] = useState<string | null>(null)
  const [loading, setLoading] = useState(!initialSchedule)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [selectedClass, setSelectedClass] = useState<ScheduleClass | null>(null)

  const load = useCallback(async (date: string, isRefresh = false) => {
    const key = scheduleCacheKey(date)
    if (!isRefresh) {
      const hit = getPageCache<ScheduleData>(key)
      if (hit) {
        setData(hit)
        setSelectedDate(hit.date)
        setLoading(false)
        setError(null)
        return
      }
      setLoading(true)
    } else {
      setRefreshing(true)
      invalidateUserPageCaches(vkUserId)
    }
    setError(null)

    try {
      const [schedule, filters] = await Promise.all([
        fetchSchedule(date, isRefresh),
        isRefresh || !getPageCache('schedule-filters')
          ? fetchScheduleFilters(isRefresh)
          : Promise.resolve(null),
      ])
      setData(schedule)
      setSelectedDate(schedule.date)
      setPageCache(scheduleCacheKey(schedule.date), schedule)
      if (filters) {
        setFilterOptions(filters)
        setPageCache('schedule-filters', filters)
      }
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : 'Не удалось загрузить расписание'
      if (message.includes('прошедший день')) {
        const today = localTodayIso()
        if (date !== today) {
          setSelectedDate(today)
          return
        }
      }
      setError(message)
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [vkUserId])

  useEffect(() => {
    void load(selectedDate)
  }, [load, selectedDate])

  useEffect(() => {
    if (getPageCache('schedule-filters')) return
    void fetchScheduleFilters()
      .then((filters) => {
        setFilterOptions(filters)
        setPageCache('schedule-filters', filters)
      })
      .catch(() => setFilterOptions(null))
  }, [])

  useEffect(() => {
    if (favoriteTrainerId != null && !guestMode) {
      setTrainerId(favoriteTrainerId)
    }
  }, [favoriteTrainerId, guestMode])

  const filteredClasses = useMemo(() => {
    if (!data) return []
    return data.classes.filter((item) => {
      if (trainerId != null && item.staffId !== trainerId) {
        return false
      }
      if (serviceKey) {
        if (serviceKey.startsWith('id:')) {
          const id = Number(serviceKey.slice(3))
          if (item.serviceId !== id) return false
        } else if (serviceKey.startsWith('title:')) {
          const title = serviceKey.slice(6)
          if (item.serviceTitle.toLowerCase() !== title) return false
        }
      }
      return true
    })
  }, [data, trainerId, serviceKey])

  const hasActiveFilters = trainerId != null || serviceKey != null
  const dayLabel = data?.dayLabel ?? 'Расписание'

  return (
    <div className="schedule-page">
      <AppHeader
        title="Расписание"
        showCabinetButton={false}
        onBack={onBack}
      />

      <PullToRefresh
        onRefresh={() => load(selectedDate, true)}
        refreshing={refreshing}
      >
      <div className="schedule-page__content">
        <section className="schedule-hero">
          <p className="schedule-hero__eyebrow">Расписание</p>
          <h2 className="schedule-hero__title">{dayLabel}</h2>
          {data?.dateLabel && (
            <p className="schedule-hero__subtitle">{data.dateLabel}</p>
          )}
          {guestMode && (
            <p className="schedule-hero__guest-hint">
              Можно записаться без входа — для первого визита действует пробное занятие.
            </p>
          )}
        </section>

        {data && data.days.length > 0 && (
          <div className="schedule-days" role="tablist" aria-label="Выбор дня">
            {data.days.map((day) => (
              <button
                key={day.date}
                type="button"
                role="tab"
                aria-selected={day.date === selectedDate}
                className={`schedule-days__chip${
                  day.date === selectedDate ? ' schedule-days__chip--active' : ''
                }`}
                onClick={() => setSelectedDate(day.date)}
              >
                {day.label}
              </button>
            ))}
          </div>
        )}

        {filterOptions && (filterOptions.trainers.length > 0 || filterOptions.services.length > 0) && (
          <section className="schedule-filters" aria-label="Фильтры расписания">
            <div className="schedule-filters__group">
              <p className="schedule-filters__label">Тренер</p>
              <div className="schedule-filters__chips">
                <button
                  type="button"
                  className={`schedule-filters__chip${
                    trainerId == null ? ' schedule-filters__chip--active' : ''
                  }`}
                  onClick={() => setTrainerId(null)}
                >
                  Все
                </button>
                {filterOptions.trainers.map((trainer) => (
                  <button
                    key={trainer.id}
                    type="button"
                    className={`schedule-filters__chip${
                      trainerId === trainer.id ? ' schedule-filters__chip--active' : ''
                    }`}
                    onClick={() => setTrainerId(trainer.id)}
                  >
                    {trainer.name}
                  </button>
                ))}
              </div>
            </div>

            {filterOptions.services.length > 0 && (
              <div className="schedule-filters__group">
                <p className="schedule-filters__label">Занятие</p>
                <div className="schedule-filters__chips">
                  <button
                    type="button"
                    className={`schedule-filters__chip${
                      serviceKey == null ? ' schedule-filters__chip--active' : ''
                    }`}
                    onClick={() => setServiceKey(null)}
                  >
                    Все
                  </button>
                  {filterOptions.services.map((service) => {
                    const key = serviceFilterKey(service.id, service.title)
                    return (
                      <button
                        key={key}
                        type="button"
                        className={`schedule-filters__chip${
                          serviceKey === key ? ' schedule-filters__chip--active' : ''
                        }`}
                        onClick={() => setServiceKey(key)}
                      >
                        {service.title}
                      </button>
                    )
                  })}
                </div>
              </div>
            )}

            {hasActiveFilters && (
              <button
                type="button"
                className="schedule-filters__reset"
                onClick={() => {
                  setTrainerId(null)
                  setServiceKey(null)
                }}
              >
                Сбросить фильтры
              </button>
            )}
          </section>
        )}

        {loading ? (
          <SchedulePageSkeleton />
        ) : !data || filteredClasses.length === 0 ? (
          <div className="lotos-empty lotos-card schedule-page__empty">
            <p className="schedule-page__empty-title">
              {hasActiveFilters ? 'Нет занятий по фильтру' : 'Занятий нет'}
            </p>
            <p>
              {hasActiveFilters
                ? 'Попробуйте другой день или сбросьте фильтры.'
                : 'На этот день в расписании пока ничего не запланировано.'}
            </p>
          </div>
        ) : (
          <div className="schedule-page__list">
            {filteredClasses.map((item) => (
              <ScheduleClassCard
                key={item.id}
                item={item}
                onClick={() => setSelectedClass(item)}
              />
            ))}
          </div>
        )}
      </div>
      </PullToRefresh>

      {selectedClass && data && (
        <ScheduleClassModal
          item={selectedClass}
          dayLabel={data.dayLabel}
          vkUserId={vkUserId}
          studioName={studioName}
          authenticated={authenticated}
          onClose={() => setSelectedClass(null)}
          onBooked={() => void load(selectedDate, true)}
          onAuthenticated={onAuthenticated}
          onError={setError}
        />
      )}

      {error && (
        <Snackbar onClose={() => setError(null)} duration={5000}>
          {error}
        </Snackbar>
      )}
    </div>
  )
}
