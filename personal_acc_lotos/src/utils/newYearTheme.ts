const STORAGE_KEY = 'lotos_new_year_theme'

export function readCachedNewYearTheme(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

export function applyNewYearTheme(enabled: boolean): void {
  const root = document.documentElement
  if (enabled) {
    root.setAttribute('data-lotos-season', 'new-year')
  } else {
    root.removeAttribute('data-lotos-season')
  }
  try {
    localStorage.setItem(STORAGE_KEY, enabled ? '1' : '0')
  } catch {
    // кэш только ускоряет следующий запуск
  }
}
