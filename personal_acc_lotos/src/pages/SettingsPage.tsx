import { Snackbar, Switch } from '@vkontakte/vkui'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { clearBootCache } from '../api/auth'
import { updateSettings } from '../api/settings'
import { ApiError } from '../api/client'
import {
  prefetchSettings,
  readSettingsCache,
  waitSettings,
  type SettingsPageCache,
} from '../api/homePrefetch'
import { setPageCache, settingsCacheKey } from '../api/pageCache'
import { AppHeader } from '../components/AppHeader'
import { ConfirmModal } from '../components/ui/ConfirmModal'
import { FaqSection } from '../components/ui/FaqSection'
import { RevealStack } from '../components/ui/RevealStack'
import { SettingsPageSkeleton } from '../components/ui/skeletons/PageSkeletons'
import { StudioContactSection } from '../components/ui/StudioContactSection'
import { useLotosTheme } from '../hooks/useLotosTheme'
import { TAB_SNACKBAR_OFFSET } from '../uiOffsets'
import './SettingsPage.css'

type SettingsPageProps = {
  vkUserId: number
  phoneDisplay: string | null
  clientName: string | null
  vkGroupId?: number
  onStartTour?: () => void
  onLogout: () => void | Promise<void>
}

export function SettingsPage({
  vkUserId,
  phoneDisplay,
  clientName,
  vkGroupId,
  onStartTour,
  onLogout,
}: SettingsPageProps) {
  const { isDark, setColorScheme } = useLotosTheme()
  const cachedSettings = readSettingsCache(vkUserId)
  const [loading, setLoading] = useState(!cachedSettings)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [favoriteTrainerId, setFavoriteTrainerId] = useState<number | null>(
    cachedSettings?.favoriteTrainerId ?? null,
  )
  const [trainers, setTrainers] = useState<{ id: number; name: string }[]>(
    cachedSettings?.trainers ?? [],
  )
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [abonementTitle, setAbonementTitle] = useState<string | null>(
    cachedSettings?.abonementTitle ?? null,
  )
  const [abonementRemaining, setAbonementRemaining] = useState<number | null>(
    cachedSettings?.abonementRemaining ?? null,
  )

  const applySettingsCache = useCallback((payload: SettingsPageCache) => {
    setFavoriteTrainerId(payload.favoriteTrainerId)
    setTrainers(payload.trainers)
    setAbonementTitle(payload.abonementTitle)
    setAbonementRemaining(payload.abonementRemaining)
  }, [])

  const load = useCallback(async () => {
    const cached = readSettingsCache(vkUserId)
    if (cached) {
      applySettingsCache(cached)
      setLoading(false)
      setError(null)
      return
    }

    setLoading(true)
    setError(null)
    try {
      const prefetched = await waitSettings(vkUserId)
      const payload = prefetched ?? (await prefetchSettings(vkUserId))
      if (!payload) {
        throw new Error('Не удалось загрузить настройки')
      }
      applySettingsCache(payload)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Не удалось загрузить настройки')
    } finally {
      setLoading(false)
    }
  }, [applySettingsCache, vkUserId])

  useEffect(() => {
    void load()
  }, [load])

  function handleThemeChange(enabled: boolean) {
    const scheme = enabled ? 'dark' : 'light'
    const previousScheme = enabled ? 'light' : 'dark'
    setColorScheme(scheme)
    clearBootCache(vkUserId)
    setError(null)

    void updateSettings(vkUserId, { colorScheme: scheme })
      .then((saved) => {
        if (saved.colorScheme !== scheme) {
          throw new ApiError('save_failed', 'Тема не сохранилась на сервере')
        }
        const cached = readSettingsCache(vkUserId)
        if (cached) {
          setPageCache(settingsCacheKey(vkUserId), {
            ...cached,
            settings: saved,
          })
        }
      })
      .catch((err) => {
        setColorScheme(previousScheme)
        setError(err instanceof ApiError ? err.message : 'Не удалось сохранить тему')
      })
  }

  async function handleTrainerSelect(trainerId: number | null) {
    setSaving(true)
    setError(null)
    try {
      if (trainerId === null) {
        const settings = await updateSettings(vkUserId, { clearFavorite: true })
        const nextFavorite = settings.favoriteTrainer?.id ?? null
        setFavoriteTrainerId(nextFavorite)
        const cached = readSettingsCache(vkUserId)
        if (cached) {
          setPageCache(settingsCacheKey(vkUserId), {
            ...cached,
            favoriteTrainerId: nextFavorite,
            settings,
          })
        }
        return
      }

      const trainer = trainers.find((item) => item.id === trainerId)
      if (!trainer) return

      const settings = await updateSettings(vkUserId, {
        favoriteStaffId: trainer.id,
        favoriteStaffName: trainer.name,
      })
      const nextFavorite = settings.favoriteTrainer?.id ?? null
      setFavoriteTrainerId(nextFavorite)
      const cached = readSettingsCache(vkUserId)
      if (cached) {
        setPageCache(settingsCacheKey(vkUserId), {
          ...cached,
          favoriteTrainerId: nextFavorite,
          settings,
        })
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Не удалось сохранить тренера')
    } finally {
      setSaving(false)
    }
  }

  async function handleLogoutConfirm() {
    setLogoutConfirmOpen(false)
    await onLogout()
  }

  const contactContext = useMemo(
    () => ({
      clientName,
      phoneDisplay,
      abonementTitle,
      abonementRemaining,
    }),
    [abonementRemaining, abonementTitle, clientName, phoneDisplay],
  )

  return (
    <div className="settings-page">
      <AppHeader title="Настройки" showCabinetButton={false} />

      <main className="settings-page__content">
        {loading ? (
          <SettingsPageSkeleton />
        ) : (
          <RevealStack>
            {phoneDisplay && (
              <p className="settings-page__account">Аккаунт: {phoneDisplay}</p>
            )}

            <section className="settings-section lotos-card">
              <h2 className="settings-section__title">Любимый тренер</h2>
              <p className="settings-section__hint">
                В расписании можно быстро смотреть занятия выбранного тренера.
              </p>
              <div className="settings-chips">
                <button
                  type="button"
                  className={`settings-chips__item${
                    favoriteTrainerId === null ? ' settings-chips__item--active' : ''
                  }`}
                  disabled={saving}
                  onClick={() => void handleTrainerSelect(null)}
                >
                  Не выбран
                </button>
                {trainers.map((trainer) => (
                  <button
                    key={trainer.id}
                    type="button"
                    className={`settings-chips__item${
                      favoriteTrainerId === trainer.id ? ' settings-chips__item--active' : ''
                    }`}
                    disabled={saving}
                    onClick={() => void handleTrainerSelect(trainer.id)}
                  >
                    {trainer.name}
                  </button>
                ))}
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
                <Switch
                  checked={isDark}
                  onChange={(event) => handleThemeChange(event.target.checked)}
                />
              </div>
            </section>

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

            {onStartTour && (
              <section className="settings-section lotos-card">
                <div className="settings-toggle">
                  <div>
                    <h2 className="settings-section__title">Как всё устроено</h2>
                    <p className="settings-section__hint">
                      Короткое знакомство с разделами приложения.
                    </p>
                  </div>
                  <button type="button" className="settings-tour__button" onClick={onStartTour}>
                    Показать
                  </button>
                </div>
              </section>
            )}

            <section className="settings-section lotos-card">
              <h2 className="settings-section__title">Вопросы и ответы</h2>
              <FaqSection compact />
            </section>

            <section className="settings-section lotos-card">
              <StudioContactSection
                vkGroupId={vkGroupId}
                context={contactContext}
                onNotice={setNotice}
              />
            </section>

            <div className="settings-logout">
              <button
                type="button"
                className="settings-logout__badge"
                onClick={() => setLogoutConfirmOpen(true)}
              >
                Выйти из аккаунта
              </button>
            </div>
          </RevealStack>
        )}
      </main>

      {logoutConfirmOpen && (
        <ConfirmModal
          title="Выйти из аккаунта?"
          message="Вы выйдете из личного кабинета на этом устройстве. Для записей и абонемента потребуется снова войти по номеру телефона."
          confirmLabel="Выйти"
          onConfirm={() => void handleLogoutConfirm()}
          onClose={() => setLogoutConfirmOpen(false)}
          danger
        />
      )}

      {error && (
        <Snackbar onClose={() => setError(null)} duration={5000} offsetY={TAB_SNACKBAR_OFFSET}>
          {error}
        </Snackbar>
      )}

      {notice && (
        <Snackbar onClose={() => setNotice(null)} duration={5000} offsetY={TAB_SNACKBAR_OFFSET}>
          {notice}
        </Snackbar>
      )}
    </div>
  )
}
