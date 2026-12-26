export const BOOT_PHRASES = [
  'Сверяем занятия',
  'Подключаем интеграции',
  'Собираем расписание',
  'Ищем ваш абонемент',
  'Проверяем записи',
  'Раскладываем коврики',
  'Настраиваем свет в зале',
  'Сверяем часы студии',
  'Ловим ритм',
  'Готовим кабинет',
  'Разогреваем приложение',
  'Сверяем свободные места',
] as const

export function pickBootPhrase(): string {
  if (typeof window !== 'undefined' && window.__lotosBootLabel) {
    return window.__lotosBootLabel
  }

  const phrase = BOOT_PHRASES[Math.floor(Math.random() * BOOT_PHRASES.length)]
  if (typeof window !== 'undefined') {
    window.__lotosBootLabel = phrase
  }
  return phrase
}
