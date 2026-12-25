import { Snackbar } from '@vkontakte/vkui'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { fetchSchedule, fetchScheduleFilters } from '../api/schedule'
import { ApiError } from '../api/client'
import {
  prefetchScheduleDay,
  prefetchScheduleFilters,
  resetHomePrefetch,
  waitScheduleDay,
} from '../api/homePrefetch'
import {
  getPageCache,
  invalidatePageCache,
  invalidateUserPageCaches,
  scheduleCacheKey,
  setPageCache,
} from '../api/pageCache'
import { AppHeader } from '../components/AppHeader'
import { PullToRefresh } from '../components/ui/PullToRefresh'
import { ScheduleClassCard } from '../components/ui/ScheduleClassCard'
import { RevealStack } from '../components/ui/RevealStack'
import { ScheduleClassModal } from '../components/ui/ScheduleClassModal'
import { SchedulePageSkeleton } from '../components/ui/skeletons/PageSkeletons'
import type { ScheduleClass, ScheduleData, ScheduleFilterOptions } from '../types/schedule'
import { localTodayIso } from '../utils/format'
import { TAB_SNACKBAR_OFFSET } from '../uiOffsets'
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
  const loadSeq = useRef(0)

  const load = useCallback(async (date: string, isRefresh = false) => {
    const requestId = ++loadSeq.current
    const key = scheduleCacheKey(date)
    if (!isRefresh) {
      const hit = getPageCache<ScheduleData>(key)
      if (hit) {
        setData(hit)
        setLoading(false)
        setError(null)
        return
      }
      setLoading(true)
    } else {
      setRefreshing(true)
      resetHomePrefetch()
      invalidatePageCache(key)
      invalidatePageCache('schedule-filters')
    }
    setError(null)

    if (!isRefresh) {
      const prefetched = await waitScheduleDay(date)
      const cachedAfterPrefetch = prefetched ?? getPageCache<ScheduleData>(key)
      if (cachedAfterPrefetch) {
        if (requestId !== loadSeq.current) return
        setData(cachedAfterPrefetch)
        const cachedFilters = getPageCache<ScheduleFilterOptions>('schedule-filters')
        if (cachedFilters) {
          setFilterOptions(cachedFilters)
        }
        setLoading(false)
        setError(null)
        return
      }
    }

    try {
      const [scheduleResult, filters] = await Promise.all([
        isRefresh ? fetchSchedule(date, true) : (await prefetchScheduleDay(date)) ?? fetchSchedule(date),
        isRefresh || !getPageCache('schedule-filters')
          ? (isRefresh ? fetchScheduleFilters(true) : prefetchScheduleFilters())
          : Promise.resolve(null),
      ])
      const schedule = scheduleResult
      if (!schedule) {
        throw new Error('Не удалось загрузить расписание')
      }
      if (requestId !== loadSeq.current) {
        setPageCache(scheduleCacheKey(schedule.date), schedule)
        if (filters) {
          setFilterOptions(filters)
          setPageCache('schedule-filters', filters)
        }
        return
      }
      setData(schedule)
      setPageCache(scheduleCacheKey(schedule.date), schedule)
      if (filters) {
        setFilterOptions(filters)
        setPageCache('schedule-filters', filters)
      }
    } catch (err) {
      if (requestId !== loadSeq.current) return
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
      if (requestId === loadSeq.current) {
        setLoading(false)
        setRefreshing(false)
      }
    }
  }, [vkUserId])

  useEffect(() => {
    void load(selectedDate)
  }, [load, selectedDate])

  useEffect(() => {
    const cachedFilters = getPageCache<ScheduleFilterOptions>('schedule-filters')
    if (cachedFilters) {
      setFilterOptions(cachedFilters)
      return
    }
    void prefetchScheduleFilters()
      .then((filters) => {
        if (filters) setFilterOptions(filters)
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
  const selectedDay = data?.days.find((day) => day.date === selectedDate)
  const dayLabel = selectedDay?.label ?? data?.dayLabel ?? 'Расписание'
  const dateLabel = data?.date === selectedDate ? data.dateLabel : selectedDay?.label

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
        <section className="schedule-hero lotos-reveal">
          <p className="schedule-hero__eyebrow">Расписание</p>
          <h2 className="schedule-hero__title">{dayLabel}</h2>
          {dateLabel && dateLabel !== dayLabel && (
            <p className="schedule-hero__subtitle">{dateLabel}</p>
          )}
          {guestMode && (
            <p className="schedule-hero__guest-hint">
              Можно записаться без входа — для первого визита действует пробное занятие.
            </p>
          )}
        </section>

        {data && data.days.length > 0 && (
          <div className="schedule-days lotos-reveal" role="tablist" aria-label="Выбор дня">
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

        {loading || (data != null && data.date !== selectedDate) ? (
          <SchedulePageSkeleton />
        ) : error && !data ? (
          <div className="lotos-empty lotos-card schedule-page__empty">
            <p className="schedule-page__empty-title">Не удалось загрузить расписание</p>
            <p>{error}</p>
            <button
              type="button"
              className="lotos-btn lotos-btn--primary"
              onClick={() => void load(selectedDate, true)}
            >
              Повторить
            </button>
          </div>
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
            {hasActiveFilters && (
              <button
                type="button"
                className="lotos-btn lotos-btn--secondary"
                onClick={() => {
                  setTrainerId(null)
                  setServiceKey(null)
                }}
              >
                Сбросить фильтры
              </button>
            )}
          </div>
        ) : (
          <RevealStack className="schedule-page__list">
            {filteredClasses.map((item) => (
              <ScheduleClassCard
                key={item.id}
                item={item}
                onClick={() => setSelectedClass(item)}
              />
            ))}
          </RevealStack>
        )}
      </div>
      </PullToRefresh>

      {selectedClass && data && (
        <ScheduleClassModal
          item={selectedClass}
          dayLabel={dayLabel}
          vkUserId={vkUserId}
          studioName={studioName}
          authenticated={authenticated}
          onClose={() => setSelectedClass(null)}
          onBooked={() => {
            resetHomePrefetch()
            invalidateUserPageCaches(vkUserId)
            void load(selectedDate, true)
          }}
          onAuthenticated={onAuthenticated}
          onError={setError}
        />
      )}

      {error && (
        <Snackbar onClose={() => setError(null)} duration={5000} offsetY={TAB_SNACKBAR_OFFSET}>
          {error}
        </Snackbar>
      )}
    </div>
  )
}
