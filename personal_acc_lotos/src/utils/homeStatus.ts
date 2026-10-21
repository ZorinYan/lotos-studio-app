import type { HomeData } from '../types/home'
import { pluralizeLessons } from './format'

/** Короткая статусная строка для hero главной */
export function buildHomeStatusLine(home: HomeData | null | undefined): string {
  if (!home) {
    return 'Ваш кабинет студии'
  }

  const critical = home.alerts.find(
    (hint) => hint.type === 'low_balance' || hint.type === 'expiring',
  )
  if (critical?.message) {
    return critical.message
  }

  const next = home.nextRecord
  if (next) {
    const when = [next.dateLabel, next.time ? `в ${next.time}` : null]
      .filter(Boolean)
      .join(' ')
    if (when && next.service) {
      return `${when} — ${next.service}`
    }
    if (next.service) {
      return `Ближайшее: ${next.service}`
    }
    return 'Скоро занятие — детали ниже'
  }

  if (home.isFirstVisit) {
    return 'Выберите первое занятие в расписании'
  }

  if (home.rhythmPlan?.message) {
    return home.rhythmPlan.message
  }

  if (home.rebook?.available && home.rebook.prefs) {
    return `Можно записаться снова: ${home.rebook.prefs.serviceTitle}`
  }

  const remaining = home.abonement?.balanceRemaining
  if (remaining != null) {
    return `Осталось ${remaining} ${pluralizeLessons(remaining)} по абонементу`
  }

  if (home.alerts[0]?.message) {
    return home.alerts[0].message
  }

  return 'Откройте расписание и выберите занятие'
}
