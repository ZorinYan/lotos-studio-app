const TOUR_SEEN_KEY = 'lotos_app_tour_seen_v1'

function storageKey(vkUserId: number) {
  return `${TOUR_SEEN_KEY}:${vkUserId}`
}

export function isAppTourSeen(vkUserId: number): boolean {
  try {
    return localStorage.getItem(storageKey(vkUserId)) === '1'
  } catch {
    return false
  }
}

export function markAppTourSeen(vkUserId: number): void {
  try {
    localStorage.setItem(storageKey(vkUserId), '1')
  } catch {
    // приватный режим без localStorage: тур просто покажется ещё раз
  }
}
