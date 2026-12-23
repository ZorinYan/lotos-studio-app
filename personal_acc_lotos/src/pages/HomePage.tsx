import { Snackbar } from '@vkontakte/vkui'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { fetchAbonements, type AbonementsData } from '../api/abonement'
import { fetchHome } from '../api/home'
import { fetchRebookSlots } from '../api/schedule'
import { ApiError } from '../api/client'
import {
  getPageCache,
  homeCacheKey,
  invalidateUserPageCaches,
  setPageCache,
} from '../api/pageCache'
import { AppHeader } from '../components/AppHeader'
import { FirstVisitTips } from '../components/ui/FirstVisitTips'
import { HomeAbonementWidget } from '../components/ui/HomeAbonementWidget'
import { HomeForYou } from '../components/ui/HomeForYou'
import { HomeMoreRecords } from '../components/ui/HomeMoreRecords'
import { HomeNextRecordWidget } from '../components/ui/HomeNextRecordWidget'
import { HomeRhythmPlan } from '../components/ui/HomeRhythmPlan'
import { LotosMark } from '../components/ui/LotosMark'
import { PullToRefresh } from '../components/ui/PullToRefresh'
import { RebookModal } from '../components/ui/RebookModal'
import { RecordModal } from '../components/ui/RecordModal'
import { RevealStack } from '../components/ui/RevealStack'
import { ScheduleClassModal } from '../components/ui/ScheduleClassModal'
import { SmartHintsBanner } from '../components/ui/SmartHintsBanner'
import { HomePageSkeleton } from '../components/ui/skeletons/PageSkeletons'
import type { StudioContactTopic } from '../content/studioGuide'
import { StudioContactSheet } from '../components/ui/StudioContactSheet'
import type { HomeData, HomeHint, HomeHintAction } from '../types/home'
import type { CabinetAbonement } from '../types/cabinet'
import type { UserRecord } from '../types/records'
import type { RebookData, ScheduleClass } from '../types/schedule'
import { buildHomeStatusLine } from '../utils/homeStatus'
import { TAB_SNACKBAR_OFFSET } from '../uiOffsets'
import './HomePage.css'

function isInactiveAbonementStatus(status: string): boolean {
  const text = status.toLowerCase()
  return ['просроч', 'законч', 'архив', 'исчерп', 'замороз', 'заверш'].some((marker) =>
    text.includes(marker),
  )
}

function resolveHomeAbonement(
  home: HomeData | undefined,
  abonements: AbonementsData | undefined,
): CabinetAbonement | null {
  if (abonements?.primary) {
    return abonements.primary
  }
  if (home?.abonement) {
    return home.abonement
  }
  const items = abonements?.abonements ?? []
  if (!items.length) {
    return null
  }
  return (
    items.find((item) => !item.isFrozen && !isInactiveAbonementStatus(item.status))
    ?? items[0]
  )
}

function readHomeCache(cacheKey: string): HomeData | null {
  const cached = getPageCache<HomeData | { homeData: HomeData }>(cacheKey)
  if (!cached) {
    return null
  }
  if ('homeData' in cached && cached.homeData && 'forYou' in cached.homeData) {
    return cached.homeData
  }
  if ('studioName' in cached && 'forYou' in cached) {
    return cached
  }
  return null
}

/** Критичные подсказки — остальное уже отражено в hero/фокусе */
function buildHeroKicker(now: Date): string {
  const hour = now.getHours()
  const dayPart =
    hour >= 5 && hour < 12
      ? 'Доброе утро'
      : hour >= 12 && hour < 17
        ? 'Добрый день'
        : hour >= 17 && hour < 23
          ? 'Добрый вечер'
          : 'Доброй ночи'
  const date = new Intl.DateTimeFormat('ru-RU', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(now)
  return `${dayPart} · ${date}`
}

function criticalHints(hints: HomeHint[]): HomeHint[] {
  return hints.filter((hint) => hint.type === 'low_balance' || hint.type === 'expiring')
}

type HomePageProps = {
  vkUserId: number
  clientName: string | null
  studioName: string
  phoneDisplay: string | null
  vkGroupId?: number
  onOpenCabinet: () => void
  onOpenRecords: () => void
  onOpenSchedule: () => void
  onOpenSettings: () => void
}

export function HomePage({
  vkUserId,
  clientName,
  studioName,
  phoneDisplay,
  vkGroupId,
  onOpenCabinet,
  onOpenRecords,
  onOpenSchedule,
  onOpenSettings,
}: HomePageProps) {
  const cacheKey = homeCacheKey(vkUserId)
  const cachedHome = readHomeCache(cacheKey)

  const [homeData, setHomeData] = useState<HomeData | null>(cachedHome)
  const [loading, setLoading] = useState(!cachedHome)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [rebookData, setRebookData] = useState<RebookData | null>(null)
  const [rebookLoading, setRebookLoading] = useState(false)
  const [contactTopic, setContactTopic] = useState<StudioContactTopic | null>(null)
  const [selectedRecord, setSelectedRecord] = useState<UserRecord | null>(null)
  const [selectedClass, setSelectedClass] = useState<ScheduleClass | null>(null)

  const load = useCallback(async (isRefresh = false) => {
    if (!isRefresh) {
      const cached = readHomeCache(cacheKey)
      if (cached) {
        setHomeData(cached)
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

    const [homeResult, abonementResult] = await Promise.allSettled([
      fetchHome(vkUserId, isRefresh),
      fetchAbonements(vkUserId),
    ])

    let abonementsData: AbonementsData | undefined
    if (abonementResult.status === 'fulfilled') {
      abonementsData = abonementResult.value
    }

    if (homeResult.status === 'fulfilled') {
      const home = homeResult.value
      const nextHome = {
        ...home,
        abonement: resolveHomeAbonement(home, abonementsData),
      }
      setHomeData(nextHome)
      setPageCache(cacheKey, nextHome)
    } else {
      setHomeData(null)
      const reason = homeResult.reason
      const message =
        reason instanceof ApiError ? reason.message : 'Не удалось загрузить данные главной'
      setError(message)
    }

    setLoading(false)
    setRefreshing(false)
  }, [cacheKey, vkUserId])

  useEffect(() => {
    void load()
  }, [load])

  const handleBookAgain = useCallback(async () => {
    setRebookLoading(true)
    setError(null)
    try {
      const data = await fetchRebookSlots(vkUserId)
      setRebookData(data)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Не удалось подобрать занятия')
    } finally {
      setRebookLoading(false)
    }
  }, [vkUserId])

  const contactContext = useMemo(
    () => ({
      clientName,
      phoneDisplay,
      abonementTitle: homeData?.abonement?.title ?? null,
      abonementRemaining: homeData?.abonement?.balanceRemaining ?? null,
    }),
    [clientName, phoneDisplay, homeData?.abonement],
  )

  const handleHintAction = useCallback(
    (action: HomeHintAction) => {
      if (action === 'schedule') {
        onOpenSchedule()
        return
      }
      if (action === 'rebook') {
        void handleBookAgain()
        return
      }
      if (action === 'contact_renew') {
        if (!vkGroupId) {
          setNotice('Напишите нам в сообщения сообщества VK.')
          return
        }
        setContactTopic('renew')
      }
    },
    [handleBookAgain, onOpenSchedule, vkGroupId],
  )

  const firstName = clientName?.split(' ')[0]
  const greeting = firstName ? firstName : 'Здравствуйте'
  const heroKicker = useMemo(() => buildHeroKicker(new Date()), [])
  const statusLine = useMemo(() => buildHomeStatusLine(homeData), [homeData])
  const displayStudio = homeData?.studioName ?? studioName
  const routeUrl = homeData?.routeUrl ?? null

  const alerts = criticalHints(homeData?.alerts ?? [])
  const hasNextRecord = Boolean(homeData?.nextRecord)
  const hasRhythm = Boolean(homeData?.rhythmPlan)
  const hasRebook =
    Boolean(
      homeData?.rebook?.available
      && homeData.rebook.prefs
      && (homeData.rebook.slotsCount ?? 0) > 0,
    ) && !hasRhythm
  const extraRecords = (homeData?.upcomingRecords ?? []).filter(
    (record) => record.id !== homeData?.nextRecord?.id,
  )

  return (
    <div className="home-page">
      <AppHeader showCabinetButton={false} />

      <PullToRefresh onRefresh={() => load(true)} refreshing={refreshing}>
        <main className="home-page__content">
          <section className="home-hero">
            <div className="home-hero__aura" aria-hidden="true" />
            <LotosMark size={118} bloom={false} className="home-hero__mark" />
            <p className="home-hero__eyebrow lotos-kicker">{heroKicker}</p>
            <h2 className="home-hero__greeting">{greeting}</h2>
            <p
              className={`home-hero__lead${loading ? ' home-hero__lead--loading' : ''}`}
            >
              {loading ? 'Загружаем ваш статус…' : statusLine}
            </p>
          </section>

          {loading ? (
            <HomePageSkeleton />
          ) : error && !homeData ? (
            <section className="home-focus-empty lotos-card">
              <p className="home-focus-empty__eyebrow">Главная</p>
              <h3 className="home-focus-empty__title">Не удалось загрузить кабинет</h3>
              <p className="home-focus-empty__text">{error}</p>
              <button
                type="button"
                className="lotos-btn lotos-btn--primary lotos-btn--stretched"
                onClick={() => void load(true)}
              >
                Повторить
              </button>
            </section>
          ) : (
            <RevealStack className="home-page__stack">
              {homeData?.isFirstVisit && (
                <FirstVisitTips onOpenHelp={onOpenSettings} />
              )}

              {/* Один фокусный блок */}
              <div className="home-focus">
                {hasNextRecord && homeData?.nextRecord ? (
                  <HomeNextRecordWidget
                    record={homeData.nextRecord}
                    studioName={displayStudio}
                    routeUrl={routeUrl}
                    onOpenRecords={onOpenRecords}
                  />
                ) : hasRhythm && homeData?.rhythmPlan ? (
                  <HomeRhythmPlan
                    plan={homeData.rhythmPlan}
                    loading={rebookLoading}
                    onBook={() => void handleBookAgain()}
                    onOpenSchedule={onOpenSchedule}
                  />
                ) : hasRebook && homeData?.rebook?.prefs ? (
                  <section className="home-rebook lotos-card">
                    <div className="home-rebook__body">
                      <p className="home-rebook__eyebrow">Быстрая запись</p>
                      <h3 className="home-rebook__title">Записаться снова</h3>
                      <p className="home-rebook__text">
                        {homeData.rebook.prefs.serviceTitle}
                        {' · '}
                        {homeData.rebook.prefs.staffName}
                        {homeData.rebook.slotsCount
                          ? ` · ${homeData.rebook.slotsCount} свободных слотов`
                          : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      className="lotos-btn lotos-btn--primary home-rebook__btn"
                      disabled={rebookLoading}
                      onClick={() => void handleBookAgain()}
                    >
                      {rebookLoading ? 'Ищем…' : 'Выбрать время'}
                    </button>
                  </section>
                ) : (
                  <section className="home-focus-empty lotos-card">
                    <p className="home-focus-empty__eyebrow">Дальше</p>
                    <h3 className="home-focus-empty__title">Выберите занятие</h3>
                    <p className="home-focus-empty__text">
                      Откройте расписание и запишитесь в пару касаний.
                    </p>
                    <button
                      type="button"
                      className="lotos-btn lotos-btn--primary lotos-btn--stretched"
                      onClick={onOpenSchedule}
                    >
                      Смотреть расписание
                    </button>
                  </section>
                )}
              </div>

              <HomeAbonementWidget
                abonement={homeData?.abonement ?? null}
                onOpenCabinet={onOpenCabinet}
                compact
              />

              {alerts.length > 0 && (
                <SmartHintsBanner hints={alerts} onAction={handleHintAction} />
              )}

              {extraRecords.length > 0 && (
                <HomeMoreRecords
                  records={extraRecords}
                  onOpenRecord={setSelectedRecord}
                  onOpenRecords={onOpenRecords}
                />
              )}

              <HomeForYou
                data={homeData?.forYou}
                onSelectClass={setSelectedClass}
                onOpenSchedule={onOpenSchedule}
              />
            </RevealStack>
          )}
        </main>
      </PullToRefresh>

      {rebookData && (
        <RebookModal
          prefs={rebookData.prefs}
          classes={rebookData.classes}
          vkUserId={vkUserId}
          studioName={displayStudio}
          onClose={() => setRebookData(null)}
          onBooked={() => void load(true)}
          onError={setError}
        />
      )}

      {selectedClass && (
        <ScheduleClassModal
          item={selectedClass}
          dayLabel={selectedClass.dateLabel}
          vkUserId={vkUserId}
          studioName={displayStudio}
          authenticated
          onClose={() => setSelectedClass(null)}
          onBooked={() => {
            setSelectedClass(null)
            void load(true)
          }}
          onError={setError}
        />
      )}

      {selectedRecord && (
        <RecordModal
          record={selectedRecord}
          vkUserId={vkUserId}
          studioName={displayStudio}
          onClose={() => setSelectedRecord(null)}
          onCancelled={() => void load(true)}
          onError={setError}
        />
      )}

      {contactTopic && vkGroupId && (
        <StudioContactSheet
          topic={contactTopic}
          context={contactContext}
          vkGroupId={vkGroupId}
          onClose={() => setContactTopic(null)}
          onNotice={setNotice}
        />
      )}

      {error && (
        <Snackbar onClose={() => setError(null)} duration={5000} offsetY={TAB_SNACKBAR_OFFSET}>
          {error}
        </Snackbar>
      )}

      {notice && (
        <Snackbar onClose={() => setNotice(null)} duration={5000} offsetY={TAB_SNACKBAR_OFFSET}>
          {notice}
        </Snackbar>
      )}
    </div>
  )
}
