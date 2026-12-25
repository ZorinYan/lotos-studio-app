import type { HomeData } from '../types/home'
import { apiFetch, withRefresh } from './client'

export function fetchHome(
  vkUserId: number,
  refresh = false,
  options?: { silentSessionExpiry?: boolean },
) {
  return apiFetch<HomeData>(
    withRefresh(`/api/home?vk_user_id=${vkUserId}`, refresh),
    { silentSessionExpiry: options?.silentSessionExpiry },
  )
}
