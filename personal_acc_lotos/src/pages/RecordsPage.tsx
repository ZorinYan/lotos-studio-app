import { Snackbar } from '@vkontakte/vkui'
import { useCallback, useEffect, useRef, useState } from 'react'
import { fetchRecords } from '../api/records'
import { ApiError } from '../api/client'
import {
  prefetchRecords,
  resetHomePrefetch,
  waitRecords,
} from '../api/homePrefetch'
import {
  getPageCache,
  invalidatePageCache,
  invalidateUserPageCaches,
  recordsCacheKey,
  setPageCache,
} from '../api/pageCache'
import { AppHeader } from '../components/AppHeader'
import { PullToRefresh } from '../components/ui/PullToRefresh'
import { RevealStack } from '../components/ui/RevealStack'
import { RecordsPageSkeleton } from '../components/ui/skeletons/PageSkeletons'
import { RecordCard } from '../components/ui/RecordCard'
import { RecordModal } from '../components/ui/RecordModal'
import type { RecordFilter, RecordsData, UserRecord } from '../types/records'
import { TAB_SNACKBAR_OFFSET } from '../uiOffsets'
import './RecordsPage.css'

type RecordsPageProps = {
  vkUserId: number
  studioName: string
  onBack?: () => void
  onOpenSchedule?: () => void
}

const FILTERS: { id: RecordFilter; label: string }[] = [
  { id: 'all', label: 'Все' },
  { id: 'upcoming', label: 'Предстоящие' },
  { id: 'past', label: 'Прошедшие' },
]

export function RecordsPage({ vkUserId, studioName, onBack, onOpenSchedule }: RecordsPageProps) {
  const [filter, setFilter] = useState<RecordFilter>('all')
  const initialCache = getPageCache<RecordsData>(recordsCacheKey(vkUserId, 'all'))
  const [data, setData] = useState<RecordsData | null>(initialCache)
  const [loading, setLoading] = useState(!initialCache)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [selectedRecord, setSelectedRecord] = useState<UserRecord | null>(null)
  const loadSeq = useRef(0)

  const load = useCallback(async (nextFilter: RecordFilter, isRefresh = false) => {
    const requestId = ++loadSeq.current
    const key = recordsCacheKey(vkUserId, nextFilter)
    if (!isRefresh) {
      const hit = getPageCache<RecordsData>(key)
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
    }
    setError(null)

    if (!isRefresh) {
      const prefetched = await waitRecords(vkUserId, nextFilter)
      const cachedAfterPrefetch = prefetched ?? getPageCache<RecordsData>(key)
      if (cachedAfterPrefetch) {
        if (requestId !== loadSeq.current) return
        setData(cachedAfterPrefetch)
        setLoading(false)
        setError(null)
        return
      }
    }

    try {
      const records = isRefresh
        ? await fetchRecords(vkUserId, nextFilter, true)
        : (await prefetchRecords(vkUserId, nextFilter)) ?? await fetchRecords(vkUserId, nextFilter)
      if (!records) {
        throw new Error('Не удалось загрузить записи')
      }
      if (requestId !== loadSeq.current) {
        setPageCache(key, records)
        return
      }
      setData(records)
      setPageCache(key, records)
    } catch (err) {
      if (requestId !== loadSeq.current) return
      setError(err instanceof ApiError ? err.message : 'Не удалось загрузить записи')
    } finally {
      if (requestId === loadSeq.current) {
        setLoading(false)
        setRefreshing(false)
      }
    }
  }, [vkUserId])

  useEffect(() => {
    void load(filter)
  }, [filter, load])

  const emptyText =
    filter === 'upcoming'
      ? 'Нет предстоящих занятий'
      : filter === 'past'
        ? 'История записей пока пуста'
        : 'Записей пока нет'

  return (
    <div className="records-page">
      <AppHeader title="Записи" showCabinetButton={false} onBack={onBack} />

      <PullToRefresh
        onRefresh={() => load(filter, true)}
        refreshing={refreshing}
      >
      <div className="records-page__content">
        <section className="records-hero lotos-reveal">
          <p className="records-hero__eyebrow">Мои занятия</p>
          <h2 className="records-hero__title">Мои записи</h2>
          {data && (
            <p className="records-hero__subtitle">
              {data.counts.upcoming} предстоящих · {data.counts.past} прошедших
            </p>
          )}
        </section>

        <div className="records-filters lotos-reveal" role="tablist" aria-label="Фильтр записей">
          {FILTERS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={filter === item.id}
              className={`records-filters__chip${
                filter === item.id ? ' records-filters__chip--active' : ''
              }`}
              onClick={() => setFilter(item.id)}
            >
              {item.label}
              {data && (
                <span className="records-filters__count">
                  {data.counts[item.id]}
                </span>
              )}
            </button>
          ))}
        </div>

        {loading || (data != null && data.filter !== filter) ? (
          <RecordsPageSkeleton />
        ) : error && !data ? (
          <div className="lotos-empty lotos-card records-page__empty">
            <p className="records-page__empty-title">Не удалось загрузить записи</p>
            <p>{error}</p>
            <button
              type="button"
              className="lotos-btn lotos-btn--primary"
              onClick={() => void load(filter, true)}
            >
              Повторить
            </button>
          </div>
        ) : !data || data.records.length === 0 ? (
          <div className="lotos-empty lotos-card records-page__empty">
            <p className="records-page__empty-title">{emptyText}</p>
            <p>Запишитесь на занятие через расписание студии.</p>
            {onOpenSchedule && (
              <button
                type="button"
                className="lotos-btn lotos-btn--primary"
                onClick={onOpenSchedule}
              >
                Смотреть расписание
              </button>
            )}
          </div>
        ) : (
          <RevealStack className="records-page__list">
            {data.records.map((record) => (
              <RecordCard
                key={record.id}
                record={record}
                onClick={() => setSelectedRecord(record)}
              />
            ))}
          </RevealStack>
        )}
      </div>
      </PullToRefresh>

      {selectedRecord && (
        <RecordModal
          record={selectedRecord}
          vkUserId={vkUserId}
          studioName={studioName}
          onClose={() => setSelectedRecord(null)}
          onCancelled={() => {
            resetHomePrefetch()
            invalidateUserPageCaches(vkUserId)
            void load(filter, true)
          }}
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
