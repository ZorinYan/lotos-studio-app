import { Snackbar, Switch } from '@vkontakte/vkui'
import { useCallback, useEffect, useState } from 'react'
import { fetchStaffSettings, updateStaffSettings, type StaffSettings } from '../api/staff'
import { clearBootCache } from '../api/auth'
import { ApiError } from '../api/client'
import { getPageCache, setPageCache, staffSettingsCacheKey } from '../api/pageCache'
import { AppHeader } from '../components/AppHeader'
import { RevealStack } from '../components/ui/RevealStack'
import { SettingsPageSkeleton } from '../components/ui/skeletons/PageSkeletons'
import { useLotosTheme } from '../hooks/useLotosTheme'
import { TAB_SNACKBAR_OFFSET } from '../uiOffsets'
import './SettingsPage.css'

type StaffSettingsPageProps = {
  vkUserId: number
}

export function StaffSettingsPage({ vkUserId }: StaffSettingsPageProps) {
  const { isDark, setColorScheme } = useLotosTheme()
  const cachedSettings = getPageCache<StaffSettings>(staffSettingsCacheKey(vkUserId))
  const [loading, setLoading] = useState(!cachedSettings)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    const cached = getPageCache<StaffSettings>(staffSettingsCacheKey(vkUserId))
    if (cached) {
      setColorScheme(cached.colorScheme)
      setLoading(false)
      setError(null)
      return
    }
    setLoading(true)
    setError(null)
    try {
      const settings = await fetchStaffSettings(vkUserId)
      setPageCache(staffSettingsCacheKey(vkUserId), settings)
      setColorScheme(settings.colorScheme as 'light' | 'dark')
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Не удалось загрузить настройки')
    } finally {
      setLoading(false)
    }
  }, [vkUserId, setColorScheme])

  useEffect(() => {
    void load()
  }, [load])

  function handleThemeChange(enabled: boolean) {
    const scheme: 'light' | 'dark' = enabled ? 'dark' : 'light'
    const previousScheme = enabled ? 'light' : 'dark'

    setColorScheme(scheme)
    clearBootCache(vkUserId)
    setError(null)

    setSaving(true)
    void updateStaffSettings(vkUserId, { colorScheme: scheme })
      .then(() => {
        const cached = getPageCache<StaffSettings>(staffSettingsCacheKey(vkUserId))
        if (cached) {
          setPageCache(staffSettingsCacheKey(vkUserId), { ...cached, colorScheme: scheme })
        }
      })
      .catch((err) => {
        setColorScheme(previousScheme)
        setError(err instanceof ApiError ? err.message : 'Не удалось сохранить тему')
      })
      .finally(() => setSaving(false))
  }

  return (
    <div className="settings-page">
      <AppHeader title="Настройки" showCabinetButton={false} />

      <main className="settings-page__content">
        {loading ? (
          <SettingsPageSkeleton />
        ) : (
          <RevealStack>
            <section className="settings-section lotos-card">
              <h2 className="settings-section__title">Документы</h2>
              <p className="settings-section__hint">
                Политика конфиденциальности и пользовательское соглашение мини-приложения.
              </p>
              <div className="settings-docs">
                <a href="/privacy.html">Политика конфиденциальности</a>
                <a href="/terms.html">Пользовательское соглашение</a>
              </div>
            </section>

            <section className="settings-section lotos-card">
              <div className="settings-toggle">
                <div>
                  <h2 className="settings-section__title">Тёмная тема</h2>
                  <p className="settings-section__hint">
                    Комфортный тёмный режим с теми же фирменными оттенками Lotos.
                  </p>
                </div>
                <Switch checked={isDark} onChange={(event) => handleThemeChange(event.target.checked)} disabled={saving} />
              </div>
            </section>
          </RevealStack>
        )}
      </main>

      {error && (
        <Snackbar onClose={() => setError(null)} duration={5000} offsetY={TAB_SNACKBAR_OFFSET}>
          {error}
        </Snackbar>
      )}
    </div>
  )
}

