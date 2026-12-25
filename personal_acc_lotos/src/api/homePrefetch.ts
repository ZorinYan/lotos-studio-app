import type { CabinetAbonement, CabinetData } from '../types/cabinet'
import type { HomeData } from '../types/home'
import type { RecordsData } from '../types/records'
import type { ScheduleData, ScheduleFilterOptions } from '../types/schedule'
import { localTodayIso } from '../utils/format'
import { fetchAbonements, type AbonementsData } from './abonement'
import { fetchCabinet } from './cabinet'
import { fetchHome } from './home'
import {
  abonementsCacheKey,
  cabinetCacheKey,
  getPageCache,
  homeCacheKey,
  recordsCacheKey,
  scheduleCacheKey,
  setPageCache,
  settingsCacheKey,
} from './pageCache'
import { fetchRecords } from './records'
import { fetchSchedule, fetchScheduleFilters } from './schedule'
import { fetchSettings, type UserSettings } from './settings'
import { fetchStaffHome, type StaffHomeData } from './staff'

export type SettingsPageCache = {
  favoriteTrainerId: number | null
  trainers: { id: number; name: string }[]
  abonementTitle: string | null
  abonementRemaining: number | null
  settings: UserSettings
}

const homeInflight = new Map<number, Promise<HomeData | null>>()
const staffHomeInflight = new Map<number, Promise<StaffHomeData | null>>()
const cabinetInflight = new Map<number, Promise<CabinetData | null>>()
const recordsInflight = new Map<string, Promise<RecordsData | null>>()
const scheduleInflight = new Map<string, Promise<ScheduleData | null>>()
const settingsInflight = new Map<number, Promise<SettingsPageCache | null>>()
const abonementsInflight = new Map<number, Promise<AbonementsData | null>>()
let filtersInflight: Promise<ScheduleFilterOptions | null> | null = null
let homePrefetchEpoch = 0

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

export function readHomeCache(cacheKey: string): HomeData | null {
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

export function readCabinetCache(vkUserId: number): CabinetData | null {
  return getPageCache<CabinetData>(cabinetCacheKey(vkUserId))
}

export function readSettingsCache(vkUserId: number): SettingsPageCache | null {
  return getPageCache<SettingsPageCache>(settingsCacheKey(vkUserId))
}

export async function loadAbonementsBundle(
  vkUserId: number,
  refresh = false,
  options?: { silentSessionExpiry?: boolean },
): Promise<AbonementsData> {
  if (!refresh) {
    const cached = getPageCache<AbonementsData>(abonementsCacheKey(vkUserId))
    if (cached) {
      return cached
    }
    const existing = abonementsInflight.get(vkUserId)
    if (existing) {
      const shared = await existing
      if (shared) {
        return shared
      }
    }
  }

  const epoch = homePrefetchEpoch
  const request = fetchAbonements(vkUserId, { silentSessionExpiry: options?.silentSessionExpiry })
    .then((data) => {
      if (epoch === homePrefetchEpoch) {
        setPageCache(abonementsCacheKey(vkUserId), data)
      }
      return data
    })

  if (!refresh) {
    const shared = request
      .then((data) => data)
      .catch(() => null)
      .finally(() => {
        if (abonementsInflight.get(vkUserId) === shared) {
          abonementsInflight.delete(vkUserId)
        }
      })
    abonementsInflight.set(vkUserId, shared)
  }

  return request
}

export async function loadHomeBundle(
  vkUserId: number,
  refresh = false,
  options?: { cache?: boolean; silentSessionExpiry?: boolean },
): Promise<HomeData> {
  const [homeResult, abonementResult] = await Promise.allSettled([
    fetchHome(vkUserId, refresh, { silentSessionExpiry: options?.silentSessionExpiry }),
    loadAbonementsBundle(vkUserId, refresh, { silentSessionExpiry: options?.silentSessionExpiry }),
  ])

  if (homeResult.status !== 'fulfilled') {
    throw homeResult.reason
  }

  const abonementsData = abonementResult.status === 'fulfilled' ? abonementResult.value : undefined
  const nextHome = {
    ...homeResult.value,
    abonement: resolveHomeAbonement(homeResult.value, abonementsData),
  }
  if (options?.cache !== false) {
    setPageCache(homeCacheKey(vkUserId), nextHome)
  }
  return nextHome
}

export async function loadCabinetBundle(
  vkUserId: number,
  refresh = false,
  options?: { cache?: boolean; silentSessionExpiry?: boolean },
): Promise<CabinetData> {
  const [cabinetResult, abonementResult] = await Promise.allSettled([
    fetchCabinet(vkUserId, refresh, { silentSessionExpiry: options?.silentSessionExpiry }),
    loadAbonementsBundle(vkUserId, refresh, { silentSessionExpiry: options?.silentSessionExpiry }),
  ])

  if (cabinetResult.status !== 'fulfilled') {
    throw cabinetResult.reason
  }

  let cabinet = cabinetResult.value
  if (abonementResult.status === 'fulfilled') {
    cabinet = {
      ...cabinet,
      abonements: abonementResult.value.abonements,
    }
  }
  if (options?.cache !== false) {
    setPageCache(cabinetCacheKey(vkUserId), cabinet)
  }
  return cabinet
}

export function prefetchClientHome(vkUserId: number): Promise<HomeData | null> {
  const cached = readHomeCache(homeCacheKey(vkUserId))
  if (cached) {
    return Promise.resolve(cached)
  }

  const existing = homeInflight.get(vkUserId)
  if (existing) {
    return existing
  }

  const epoch = homePrefetchEpoch
  const request = loadHomeBundle(vkUserId, false, { cache: false, silentSessionExpiry: true })
    .then((home) => {
      if (epoch !== homePrefetchEpoch) {
        return null
      }
      setPageCache(homeCacheKey(vkUserId), home)
      return home
    })
    .catch(() => null)
    .finally(() => {
      if (homeInflight.get(vkUserId) === request) {
        homeInflight.delete(vkUserId)
      }
    })
  homeInflight.set(vkUserId, request)
  return request
}

export function prefetchCabinet(vkUserId: number): Promise<CabinetData | null> {
  const cached = readCabinetCache(vkUserId)
  if (cached) {
    return Promise.resolve(cached)
  }

  const existing = cabinetInflight.get(vkUserId)
  if (existing) {
    return existing
  }

  const epoch = homePrefetchEpoch
  const request = loadCabinetBundle(vkUserId, false, { cache: false, silentSessionExpiry: true })
    .then((cabinet) => {
      if (epoch !== homePrefetchEpoch) {
        return null
      }
      setPageCache(cabinetCacheKey(vkUserId), cabinet)
      return cabinet
    })
    .catch(() => null)
    .finally(() => {
      if (cabinetInflight.get(vkUserId) === request) {
        cabinetInflight.delete(vkUserId)
      }
    })
  cabinetInflight.set(vkUserId, request)
  return request
}

export function prefetchRecords(
  vkUserId: number,
  filter: 'all' | 'upcoming' | 'past' = 'all',
): Promise<RecordsData | null> {
  const key = recordsCacheKey(vkUserId, filter)
  const cached = getPageCache<RecordsData>(key)
  if (cached) {
    return Promise.resolve(cached)
  }

  const existing = recordsInflight.get(key)
  if (existing) {
    return existing
  }

  const epoch = homePrefetchEpoch
  const request = fetchRecords(vkUserId, filter, false, { silentSessionExpiry: true })
    .then((records) => {
      if (epoch !== homePrefetchEpoch) {
        return null
      }
      setPageCache(key, records)
      return records
    })
    .catch(() => null)
    .finally(() => {
      if (recordsInflight.get(key) === request) {
        recordsInflight.delete(key)
      }
    })
  recordsInflight.set(key, request)
  return request
}

export function prefetchScheduleFilters(): Promise<ScheduleFilterOptions | null> {
  const cached = getPageCache<ScheduleFilterOptions>('schedule-filters')
  if (cached) {
    return Promise.resolve(cached)
  }
  if (filtersInflight) {
    return filtersInflight
  }

  const epoch = homePrefetchEpoch
  const request = fetchScheduleFilters()
    .then((filters) => {
      if (epoch !== homePrefetchEpoch) {
        return null
      }
      setPageCache('schedule-filters', filters)
      return filters
    })
    .catch(() => null)
    .finally(() => {
      if (filtersInflight === request) {
        filtersInflight = null
      }
    })
  filtersInflight = request
  return request
}

export function prefetchScheduleDay(date: string): Promise<ScheduleData | null> {
  const key = scheduleCacheKey(date)
  const cached = getPageCache<ScheduleData>(key)
  if (cached) {
    return Promise.resolve(cached)
  }

  const existing = scheduleInflight.get(key)
  if (existing) {
    return existing
  }

  const epoch = homePrefetchEpoch
  const request = fetchSchedule(date)
    .then((schedule) => {
      if (epoch !== homePrefetchEpoch) {
        return null
      }
      setPageCache(scheduleCacheKey(schedule.date), schedule)
      return schedule
    })
    .catch(() => null)
    .finally(() => {
      if (scheduleInflight.get(key) === request) {
        scheduleInflight.delete(key)
      }
    })
  scheduleInflight.set(key, request)
  return request
}

export function prefetchSettings(vkUserId: number): Promise<SettingsPageCache | null> {
  const cached = readSettingsCache(vkUserId)
  if (cached) {
    return Promise.resolve(cached)
  }

  const existing = settingsInflight.get(vkUserId)
  if (existing) {
    return existing
  }

  const epoch = homePrefetchEpoch
  const request = Promise.all([
    fetchSettings(vkUserId),
    prefetchScheduleFilters(),
    loadAbonementsBundle(vkUserId, false, { silentSessionExpiry: true }).catch(() => null),
  ])
    .then(([settings, filters, abonements]) => {
      if (epoch !== homePrefetchEpoch) {
        return null
      }
      const payload: SettingsPageCache = {
        favoriteTrainerId: settings.favoriteTrainer?.id ?? null,
        trainers: filters?.trainers ?? [],
        abonementTitle: abonements?.primary?.title ?? null,
        abonementRemaining: abonements?.primary?.balanceRemaining ?? null,
        settings,
      }
      setPageCache(settingsCacheKey(vkUserId), payload)
      return payload
    })
    .catch(() => null)
    .finally(() => {
      if (settingsInflight.get(vkUserId) === request) {
        settingsInflight.delete(vkUserId)
      }
    })
  settingsInflight.set(vkUserId, request)
  return request
}

export function warmupClientTabs(vkUserId: number): void {
  void prefetchClientHome(vkUserId)
  void prefetchCabinet(vkUserId)
  void prefetchRecords(vkUserId, 'all')
  void prefetchScheduleFilters()
  void prefetchScheduleDay(localTodayIso())
  void prefetchSettings(vkUserId)
}

export function waitClientHome(vkUserId: number): Promise<HomeData | null> {
  return homeInflight.get(vkUserId) ?? Promise.resolve(readHomeCache(homeCacheKey(vkUserId)))
}

export function waitCabinet(vkUserId: number): Promise<CabinetData | null> {
  return cabinetInflight.get(vkUserId) ?? Promise.resolve(readCabinetCache(vkUserId))
}

export function waitRecords(
  vkUserId: number,
  filter: 'all' | 'upcoming' | 'past' = 'all',
): Promise<RecordsData | null> {
  const key = recordsCacheKey(vkUserId, filter)
  return recordsInflight.get(key) ?? Promise.resolve(getPageCache<RecordsData>(key))
}

export function waitScheduleDay(date: string): Promise<ScheduleData | null> {
  const key = scheduleCacheKey(date)
  return scheduleInflight.get(key) ?? Promise.resolve(getPageCache<ScheduleData>(key))
}

export function waitSettings(vkUserId: number): Promise<SettingsPageCache | null> {
  return settingsInflight.get(vkUserId) ?? Promise.resolve(readSettingsCache(vkUserId))
}

export function staffHomeCacheKey(vkUserId: number): string {
  return `staff-home:${vkUserId}`
}

export function prefetchStaffHome(vkUserId: number): Promise<StaffHomeData | null> {
  const cached = getPageCache<StaffHomeData>(staffHomeCacheKey(vkUserId))
  if (cached) {
    return Promise.resolve(cached)
  }

  const existing = staffHomeInflight.get(vkUserId)
  if (existing) {
    return existing
  }

  const epoch = homePrefetchEpoch
  const request = fetchStaffHome(vkUserId, { silentSessionExpiry: true })
    .then((home) => {
      if (epoch !== homePrefetchEpoch) {
        return null
      }
      setPageCache(staffHomeCacheKey(vkUserId), home)
      return home
    })
    .catch(() => null)
    .finally(() => {
      if (staffHomeInflight.get(vkUserId) === request) {
        staffHomeInflight.delete(vkUserId)
      }
    })
  staffHomeInflight.set(vkUserId, request)
  return request
}

export function readStaffHomeCache(vkUserId: number): StaffHomeData | null {
  return getPageCache<StaffHomeData>(staffHomeCacheKey(vkUserId))
}

export function waitStaffHome(vkUserId: number): Promise<StaffHomeData | null> {
  return staffHomeInflight.get(vkUserId) ?? Promise.resolve(readStaffHomeCache(vkUserId))
}

export function resetHomePrefetch(): void {
  homePrefetchEpoch += 1
  homeInflight.clear()
  staffHomeInflight.clear()
  cabinetInflight.clear()
  recordsInflight.clear()
  scheduleInflight.clear()
  settingsInflight.clear()
  abonementsInflight.clear()
  filtersInflight = null
}
