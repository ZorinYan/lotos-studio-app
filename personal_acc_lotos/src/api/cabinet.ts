import type { CabinetData } from '../types/cabinet'
import { apiFetch, withRefresh } from './client'

export function fetchCabinet(
  vkUserId: number,
  refresh = false,
  options?: { silentSessionExpiry?: boolean },
) {
  return apiFetch<CabinetData>(
    withRefresh(`/api/cabinet?vk_user_id=${vkUserId}`, refresh),
    { silentSessionExpiry: options?.silentSessionExpiry },
  )
}
