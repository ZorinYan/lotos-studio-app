import { Snackbar } from '@vkontakte/vkui'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { fetchAbonements, type AbonementsData } from '../api/abonement'
import { fetchHome } from '../api/home'
import { fetchRebookSlots } from '../api/schedule'
import { EMPTY_STUDIO_FEED, fetchStudioFeed } from '../api/studio'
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
import { HomeNextRecordWidget } from '../components/ui/HomeNextRecordWidget'
import { HomeRhythmPlan } from '../components/ui/HomeRhythmPlan'
import { HomeStudioPlace } from '../components/ui/HomeStudioPlace'
import { HomeVkPosts } from '../components/ui/HomeVkPosts'
import { HomeVkStories } from '../components/ui/HomeVkStories'
import { PullToRefresh } from '../components/ui/PullToRefresh'
import { RebookModal } from '../components/ui/RebookModal'
import { RevealStack } from '../components/ui/RevealStack'
import { SmartHintsBanner } from '../components/ui/SmartHintsBanner'
import { HomePageSkeleton } from '../components/ui/skeletons/PageSkeletons'
import type { StudioContactTopic } from '../content/studioGuide'
import { StudioContactSheet } from '../components/ui/StudioContactSheet'
import type { HomeData, HomeHint, HomeHintAction } from '../types/home'
import type { CabinetAbonement } from '../types/cabinet'
import type { RebookData } from '../types/schedule'
import type { StudioFeed } from '../types/studio'
import { buildStudioRouteUrl } from '../utils/studioRoute'
import { buildHomeStatusLine } from '../utils/homeStatus'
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

/** Критичные подсказки — остальное уже отражено в hero/фокусе */
function criticalHints(hints: HomeHint[]): HomeHint[] {
  return hints.filter((hint) => hint.type === 'low_balance' || hint.type === 'expiring')
}

type HomeSnapshot = {
  homeData: HomeData
  studioFeed: StudioFeed | null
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
  const cachedHome = getPageCache<HomeSnapshot>(cacheKey)

  const [homeData, setHomeData] = useState<HomeData | null>(cachedHome?.homeData ?? null)
  const [studioFeed, setStudioFeed] = useState<StudioFeed | null>(cachedHome?.studioFeed ?? null)
  const [loading, setLoading] = useState(!cachedHome)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [rebookData, setRebookData] = useState<RebookData | null>(null)
  const [rebookLoading, setRebookLoading] = useState(false)
  const [contactTopic, setContactTopic] = useState<StudioContactTopic | null>(null)

  const load = useCallback(async (isRefresh = false) => {
    if (!isRefresh) {
      const cached = getPageCache<HomeSnapshot>(cacheKey)
      if (cached) {
        setHomeData(cached.homeData)
        setStudioFeed(cached.studioFeed)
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

    const [homeResult, feedResult, abonementResult] = await Promise.allSettled([
      fetchHome(vkUserId, isRefresh),
      fetchStudioFeed(isRefresh),
      fetchAbonements(vkUserId),
    ])

    let abonementsData: AbonementsData | undefined
    if (abonementResult.status === 'fulfilled') {
      abonementsData = abonementResult.value
    }

    let nextHome: HomeData | null = null
    if (homeResult.status === 'fulfilled') {
      const home = homeResult.value
      nextHome = {
        ...home,
        abonement: resolveHomeAbonement(home, abonementsData),
      }
      setHomeData(nextHome)
    } else {
      setHomeData(null)
      const reason = homeResult.reason
      const message =
        reason instanceof ApiError ? reason.message : 'Не удалось загрузить данные главной'
      setError(message)
    }

    const nextFeed =
      feedResult.status === 'fulfilled' ? feedResult.value : null
    setStudioFeed(nextFeed)

    if (nextHome) {
      setPageCache(cacheKey, { homeData: nextHome, studioFeed: nextFeed })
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
  const statusLine = useMemo(() => buildHomeStatusLine(homeData), [homeData])
  const displayStudio = homeData?.studioName ?? studioName
  const studioFeedData = studioFeed ?? EMPTY_STUDIO_FEED
  const storiesGroupUrl =
    studioFeedData.place?.groupUrl
    ?? (vkGroupId ? `https://vk.com/club${vkGroupId}` : null)
  const routeUrl = useMemo(
    () => buildStudioRouteUrl(studioFeedData.place),
    [studioFeedData.place],
  )

  const alerts = criticalHints(homeData?.alerts ?? [])
  const hasNextRecord = Boolean(homeData?.nextRecord)
  const hasRhythm = Boolean(homeData?.rhythmPlan)
  const hasRebook =
    Boolean(homeData?.rebook?.available && homeData.rebook.prefs) && !hasRhythm

  return (
    <div className="home-page">
      <AppHeader showCabinetButton={false} />

      <PullToRefresh onRefresh={() => load(true)} refreshing={refreshing}>
        <main className="home-page__content">
          <section className="home-hero lotos-reveal">
            <div className="home-hero__atmosphere" aria-hidden="true" />
            <p className="home-hero__eyebrow lotos-kicker">Мой Lotos</p>
            <h2 className="home-hero__greeting">{greeting}</h2>
            <p className="home-hero__lead">{loading ? 'Загружаем ваш статус…' : statusLine}</p>
            <div className="home-hero__actions">
              <button
                type="button"
                className="lotos-btn lotos-btn--secondary"
                onClick={onOpenSchedule}
              >
                Расписание
              </button>
            </div>
          </section>

          {loading ? (
            <HomePageSkeleton />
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

              <section className="home-page__studio" aria-label="Студия">
                <HomeVkStories
                  stories={studioFeedData.stories}
                  storiesAvailable={studioFeedData.storiesAvailable || Boolean(vkGroupId)}
                  groupUrl={storiesGroupUrl}
                />
                <HomeVkPosts posts={studioFeedData.posts} limit={1} />
                <HomeStudioPlace place={studioFeedData.place} />
              </section>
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
        <Snackbar onClose={() => setError(null)} duration={5000}>
          {error}
        </Snackbar>
      )}

      {notice && (
        <Snackbar onClose={() => setNotice(null)} duration={5000}>
          {notice}
        </Snackbar>
      )}
    </div>
  )
}
