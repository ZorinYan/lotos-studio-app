/**
 * Клиентский кэш вкладок: первая загрузка → сеть, дальше только память.
 * Обновление — перезапуск приложения или pull-to-refresh (refresh=1 на API).
 */

type CacheEntry<T> = {
  data: T
  savedAt: number
}

const store = new Map<string, CacheEntry<unknown>>()

export function getPageCache<T>(key: string): T | null {
  const entry = store.get(key)
  if (!entry) return null
  return entry.data as T
}

export function setPageCache<T>(key: string, data: T): void {
  store.set(key, { data, savedAt: Date.now() })
}

export function invalidatePageCache(key: string): void {
  store.delete(key)
}

export function invalidatePageCachePrefix(prefix: string): void {
  for (const key of store.keys()) {
    if (key.startsWith(prefix)) {
      store.delete(key)
    }
  }
}

/** Сброс кэша пользователя после записи / отмены / выхода. */
export function invalidateUserPageCaches(vkUserId: number): void {
  invalidatePageCachePrefix(`home:${vkUserId}`)
  invalidatePageCachePrefix(`cabinet:${vkUserId}`)
  invalidatePageCachePrefix(`records:${vkUserId}`)
  invalidatePageCachePrefix(`abonements:${vkUserId}`)
  invalidatePageCachePrefix(`settings:${vkUserId}`)
  invalidatePageCachePrefix(`staff-home:${vkUserId}`)
  invalidatePageCachePrefix(`staff-settings:${vkUserId}`)
  invalidatePageCachePrefix('schedule:')
  invalidatePageCache('schedule-filters')
}

export function clearPageCache(): void {
  store.clear()
}

export function homeCacheKey(vkUserId: number): string {
  return `home:${vkUserId}`
}

export function cabinetCacheKey(vkUserId: number): string {
  return `cabinet:${vkUserId}`
}

export function abonementsCacheKey(vkUserId: number): string {
  return `abonements:${vkUserId}`
}

export function settingsCacheKey(vkUserId: number): string {
  return `settings:${vkUserId}`
}

export function staffSettingsCacheKey(vkUserId: number): string {
  return `staff-settings:${vkUserId}`
}

export function recordsCacheKey(vkUserId: number, filter: string): string {
  return `records:${vkUserId}:${filter}`
}

export function scheduleCacheKey(date: string): string {
  return `schedule:${date}`
}
