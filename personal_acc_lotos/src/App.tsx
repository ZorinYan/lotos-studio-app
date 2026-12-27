import { AppRoot, ConfigProvider, Placeholder } from '@vkontakte/vkui'
import '@vkontakte/vkui/dist/vkui.css'
import './styles/motion.css'
import './styles/lotos-theme.css'
import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { clearBootCache, fetchBoot, fetchPublicConfig, logout, type AuthSessionPayload, type AuthStatus, type PublicConfig, type UserPrefs, type UserRole } from './api/auth'
import { clearPageCache } from './api/pageCache'
import { prefetchClientHome, prefetchSettings, prefetchStaffHome, readSettingsCache, resetHomePrefetch, warmupClientTabs } from './api/homePrefetch'
import { fetchSettings } from './api/settings'
import { ApiError } from './api/client'
import { registerSessionExpiredHandler } from './api/session'
import { AppTabShell } from './components/AppTabShell'
import { AppTour } from './components/AppTour'
import { LotosSplash } from './components/ui/LotosSplash'
import { WelcomeBanner } from './components/WelcomeBanner'
import type { AppTab } from './components/BottomNav'
import { AuthPage } from './pages/AuthPage'
import { ConsentGate } from './pages/ConsentGate'
import { hasPrivacyConsent, rememberPrivacyConsent } from './utils/privacyConsent'
import { CabinetPage } from './pages/CabinetPage'
import { HomePage } from './pages/HomePage'
import { RecordsPage } from './pages/RecordsPage'
import { SchedulePage } from './pages/SchedulePage'
import { SettingsPage } from './pages/SettingsPage'
import { StaffHomePage } from './pages/StaffHomePage'
import { StaffSettingsPage } from './pages/StaffSettingsPage'
import { StaffSchedulePage } from './pages/StaffSchedulePage'
import { LotosThemeProvider, useLotosTheme } from './hooks/useLotosTheme'
import { useVkApp } from './hooks/useVkApp'
import { markWelcomeBannerSeen } from './utils/welcomeBanner'
import { isAppTourSeen, markAppTourSeen } from './utils/appTour'
import { NewYearAtmosphere } from './components/NewYearAtmosphere'
import { NewYearThemeContext } from './hooks/useNewYearTheme'
import { applyNewYearTheme, readCachedNewYearTheme } from './utils/newYearTheme'
import './App.css'

applyNewYearTheme(readCachedNewYearTheme())

type Screen = 'loading' | 'auth' | AppTab

const TAB_SCREENS: AppTab[] = ['home', 'schedule', 'cabinet', 'records', 'settings']

function LotosAppShell({
  children,
  newYearTheme = false,
}: {
  children: ReactNode
  newYearTheme?: boolean
}) {
  const { colorScheme } = useLotosTheme()

  return (
    <ConfigProvider colorScheme={colorScheme}>
      <NewYearThemeContext.Provider value={newYearTheme}>
        {newYearTheme ? <NewYearAtmosphere /> : null}
        <AppRoot className="lotos-app">{children}</AppRoot>
      </NewYearThemeContext.Provider>
    </ConfigProvider>
  )
}

function AppContent() {
  const { ready, vkUser, error: vkError } = useVkApp()
  const { setColorScheme } = useLotosTheme()
  const [screen, setScreen] = useState<Screen>('loading')
  const [config, setConfig] = useState<PublicConfig | null>(null)
  const [phoneDisplay, setPhoneDisplay] = useState<string | null>(null)
  const [clientName, setClientName] = useState<string | null>(null)
  const [staffName, setStaffName] = useState<string | null>(null)
  const [staffId, setStaffId] = useState<number | null>(null)
  const [userRole, setUserRole] = useState<UserRole>('client')
  const [favoriteTrainerId, setFavoriteTrainerId] = useState<number | null>(null)
  const [bootError, setBootError] = useState<string | null>(null)
  const [sessionChecking, setSessionChecking] = useState(true)
  const [guestSchedule, setGuestSchedule] = useState(false)
  const [authenticated, setAuthenticated] = useState(false)
  const [welcomeOpen, setWelcomeOpen] = useState(false)
  const [tourOpen, setTourOpen] = useState(false)
  const [privacyAccepted, setPrivacyAccepted] = useState<boolean | null>(null)
  const [bootSettled, setBootSettled] = useState(false)
  const [newYearTheme, setNewYearTheme] = useState(readCachedNewYearTheme)

  const applyStudioTheme = useCallback((nextConfig: PublicConfig | null) => {
    const enabled = Boolean(nextConfig?.newYearTheme)
    setNewYearTheme(enabled)
    applyNewYearTheme(enabled)
  }, [])

  const applyUserPrefs = useCallback(
    (prefs: UserPrefs, options?: { showWelcome?: boolean }) => {
      setColorScheme(prefs.colorScheme)
      if (options?.showWelcome && !prefs.welcomeBannerSeen) {
        setWelcomeOpen(true)
      }
    },
    [setColorScheme],
  )

  const loadUserSettings = useCallback(async (userId: number) => {
    try {
      const cached = readSettingsCache(userId)
      const settings = cached?.settings ?? (await prefetchSettings(userId))?.settings ?? await fetchSettings(userId)
      setFavoriteTrainerId(settings.favoriteTrainer?.id ?? null)
      setColorScheme(settings.colorScheme)
      return settings
    } catch {
      setFavoriteTrainerId(null)
      return null
    }
  }, [setColorScheme])

  const applySession = useCallback((status: AuthStatus) => {
    const role = status.role ?? 'client'
    setUserRole(role)
    setAuthenticated(status.authenticated)
    if (status.authenticated) {
      setPhoneDisplay(status.phoneDisplay)
      setClientName(status.clientName)
      setStaffName(status.staffName ?? null)
      setStaffId(status.staffId ?? null)
      setGuestSchedule(false)
    } else {
      setPhoneDisplay(null)
      setClientName(null)
      setStaffName(null)
      setUserRole('client')
      setStaffId(null)
      setFavoriteTrainerId(null)
    }
  }, [])

  const checkSession = useCallback(async (userId: number) => {
    const boot = await fetchBoot(userId)
    setConfig(boot.config)
    applyStudioTheme(boot.config)
    applySession(boot.auth)
    setColorScheme(boot.prefs.colorScheme)
    if (boot.auth.authenticated) {
      if (boot.auth.role === 'staff') {
        void prefetchStaffHome(userId)
      } else {
        warmupClientTabs(userId)
      }
      setScreen('home')
      if (boot.auth.role !== 'staff' && !boot.prefs.welcomeBannerSeen) {
        setWelcomeOpen(true)
      }
      if (boot.auth.role !== 'staff') {
        void loadUserSettings(userId)
      }
    } else {
      setScreen('auth')
    }
  }, [applySession, applyStudioTheme, loadUserSettings, setColorScheme])

  useEffect(() => {
    if (!ready || !vkUser) return
    void fetchBoot(vkUser.id)
      .then((boot) => {
        if (boot.auth.authenticated && boot.auth.role === 'staff') {
          void prefetchStaffHome(vkUser.id)
        }
      })
      .catch(() => undefined)
    void prefetchClientHome(vkUser.id)
  }, [ready, vkUser])

  useEffect(() => {
    if (!ready || !vkUser) return

    let cancelled = false
    setPrivacyAccepted(null)
    setBootSettled(false)
    setScreen('loading')
    setSessionChecking(true)
    setBootError(null)

    const unlockFormTimer = window.setTimeout(() => {
      if (!cancelled) {
        setSessionChecking(false)
      }
    }, 8_000)

    void (async () => {
      try {
        const boot = await fetchBoot(vkUser.id)
        if (cancelled) return

        const accepted = Boolean(boot.prefs.privacyConsentAccepted)
        if (accepted) {
          rememberPrivacyConsent()
        }
        setConfig(boot.config)
        applyStudioTheme(boot.config)
        setPrivacyAccepted(accepted)
        if (!accepted) {
          return
        }

        applySession(boot.auth)
        setColorScheme(boot.prefs.colorScheme)
        if (boot.auth.authenticated) {
          if (boot.auth.role === 'staff') {
            void prefetchStaffHome(vkUser.id)
          } else {
            warmupClientTabs(vkUser.id)
          }
          setScreen('home')
          if (boot.auth.role !== 'staff' && !boot.prefs.welcomeBannerSeen) {
            setWelcomeOpen(true)
          }
          if (boot.auth.role !== 'staff') {
            void loadUserSettings(vkUser.id)
          }
        } else {
          setScreen('auth')
        }
      } catch (err) {
        if (cancelled) return
        const accepted = hasPrivacyConsent()
        setPrivacyAccepted(accepted)
        if (!accepted) {
          return
        }
        try {
          await checkSession(vkUser.id)
        } catch (sessionErr) {
          if (cancelled) return
          const message =
            sessionErr instanceof ApiError
              ? sessionErr.message
              : sessionErr instanceof Error
                ? sessionErr.message
                : err instanceof Error
                  ? err.message
                  : 'Не удалось загрузить приложение'
          setBootError(message)
          setScreen('auth')
        }
      } finally {
        window.clearTimeout(unlockFormTimer)
        if (!cancelled) {
          setSessionChecking(false)
          setBootSettled(true)
        }
      }
    })()

    return () => {
      cancelled = true
      window.clearTimeout(unlockFormTimer)
    }
  }, [ready, vkUser, applySession, applyStudioTheme, checkSession, loadUserSettings, setColorScheme])

  const handleAuthenticated = useCallback(async (session?: AuthSessionPayload) => {
    if (!vkUser) return

    if (session) {
      const role = session.role ?? 'client'
      setAuthenticated(true)
      setUserRole(role)
      setPhoneDisplay(session.phoneDisplay)
      setClientName(session.clientName ?? null)
      setStaffName(session.staffName ?? null)
      setStaffId(session.staffId ?? null)
      setGuestSchedule(false)
      setBootError(null)
      if (role === 'staff') {
        void prefetchStaffHome(vkUser.id)
      } else {
        warmupClientTabs(vkUser.id)
      }
      setScreen('home')
      if (role === 'client') {
        void (async () => {
          clearBootCache(vkUser.id)
          const settings = await loadUserSettings(vkUser.id)
          if (settings && !settings.welcomeBannerSeen) {
            setWelcomeOpen(true)
          }
        })()
      }
      return
    }

    try {
      const boot = await fetchBoot(vkUser.id)
      setConfig(boot.config)
      applyStudioTheme(boot.config)
      applySession(boot.auth)
      if (!boot.auth.authenticated) {
        setBootError('Сессия не сохранилась. Попробуйте войти снова.')
        setScreen('auth')
        return
      }
      setColorScheme(boot.prefs.colorScheme)
      if (boot.auth.role === 'staff') {
        void prefetchStaffHome(vkUser.id)
      } else {
        warmupClientTabs(vkUser.id)
        await loadUserSettings(vkUser.id)
        applyUserPrefs(boot.prefs, { showWelcome: true })
      }
      setScreen('home')
    } catch (err) {
      setBootError(
        err instanceof ApiError ? err.message : 'Не удалось завершить вход',
      )
      setScreen('auth')
    }
  }, [vkUser, applySession, applyStudioTheme, loadUserSettings, applyUserPrefs])

  const handleWelcomeClose = useCallback(() => {
    if (vkUser) {
      void markWelcomeBannerSeen(vkUser.id)
    }
    setWelcomeOpen(false)
    if (vkUser && !isAppTourSeen(vkUser.id)) {
      setScreen('home')
      setTourOpen(true)
    }
  }, [vkUser])

  const handleTourStep = useCallback((tab: AppTab) => {
    setGuestSchedule(false)
    setScreen(tab)
  }, [])

  const handleTourFinish = useCallback(() => {
    if (vkUser) markAppTourSeen(vkUser.id)
    setTourOpen(false)
    setScreen('home')
  }, [vkUser])

  const handleGuestScheduleBack = useCallback(() => {
    setGuestSchedule(false)
    setScreen(authenticated ? 'home' : 'auth')
  }, [authenticated])

  const handleOpenGuestSchedule = useCallback(async () => {
    if (!vkUser) return
    try {
      const publicConfig = await fetchPublicConfig()
      setConfig(publicConfig)
      applyStudioTheme(publicConfig)
    } catch {
      // расписание доступно и без публичного конфига
    }
    setGuestSchedule(true)
    setScreen('schedule')
  }, [vkUser, applyStudioTheme])

  const handleLogout = useCallback(() => {
    if (!vkUser) return
    clearBootCache(vkUser.id)
    resetHomePrefetch()
    clearPageCache()
    setPhoneDisplay(null)
    setClientName(null)
    setStaffName(null)
    setStaffId(null)
    setUserRole('client')
    setFavoriteTrainerId(null)
    setAuthenticated(false)
    setGuestSchedule(false)
    setWelcomeOpen(false)
    setTourOpen(false)
    setBootError(null)
    setScreen('auth')
    void logout(vkUser.id).catch(() => {
      // UI уже на экране входа; повторный logout не критичен
    })
  }, [vkUser])

  const forceLogout = useCallback(
    async (message?: string) => {
      if (!vkUser) return
      try {
        await logout(vkUser.id)
      } catch {
        // локально сбрасываем сессию даже если API недоступен
      }
      resetHomePrefetch()
      clearPageCache()
      setPhoneDisplay(null)
      setClientName(null)
      setStaffName(null)
      setStaffId(null)
      setUserRole('client')
      setFavoriteTrainerId(null)
      setAuthenticated(false)
      setGuestSchedule(false)
      setWelcomeOpen(false)
      setTourOpen(false)
      setBootError(
        message ?? 'Сессия завершена. Войдите снова по номеру телефона.',
      )
      setScreen('auth')
    },
    [vkUser],
  )

  useEffect(() => {
    return registerSessionExpiredHandler((message) => {
      void forceLogout(message)
    })
  }, [forceLogout])

  const handleTabNavigate = useCallback((tab: AppTab) => {
    setGuestSchedule(false)
    setScreen(tab)
  }, [])

  useEffect(() => {
    if (!ready) return
    if (vkError || !vkUser || bootSettled) {
      dismissBootSplash()
    }
  }, [ready, vkError, vkUser, bootSettled])

  // При смене вкладки всегда начинаем сверху — без «приспущенного» скролла.
  useEffect(() => {
    if (screen === 'loading' || screen === 'auth') return

    const resetScroll = () => {
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' })
      document.documentElement.scrollTop = 0
      document.body.scrollTop = 0
    }

    resetScroll()
    // После отрисовки новой вкладки ещё раз — на мобилках скролл иногда успевает восстановиться.
    const frame = window.requestAnimationFrame(resetScroll)
    return () => window.cancelAnimationFrame(frame)
  }, [screen])

  if (!ready) {
    return (
      <LotosAppShell newYearTheme={newYearTheme}>
        {hasBootSplash() ? null : <LotosSplash intro />}
      </LotosAppShell>
    )
  }

  if (vkError || !vkUser) {
    return (
      <LotosAppShell newYearTheme={newYearTheme}>
        <Placeholder title="Ошибка">
          {vkError ?? 'Не удалось определить пользователя VK'}
        </Placeholder>
      </LotosAppShell>
    )
  }

  if (!bootSettled || privacyAccepted === null) {
    return (
      <LotosAppShell newYearTheme={newYearTheme}>
        {hasBootSplash() ? null : <LotosSplash intro />}
      </LotosAppShell>
    )
  }

  if (!privacyAccepted) {
    return (
      <LotosAppShell newYearTheme={newYearTheme}>
        <ConsentGate
          vkUserId={vkUser.id}
          onAccepted={() => setPrivacyAccepted(true)}
        />
      </LotosAppShell>
    )
  }

  const user = vkUser
  const tabsForRole: AppTab[] = userRole === 'staff' ? ['home', 'schedule', 'settings'] : TAB_SCREENS
  const showTabShell = authenticated && !guestSchedule && tabsForRole.includes(screen as AppTab)

  function renderScreen() {
    if (screen === 'auth') {
      return (
        <AuthPage
          vkUser={user}
          bootError={bootError}
          initialConfig={config}
          sessionChecking={sessionChecking}
          onAuthenticated={handleAuthenticated}
          onOpenSchedule={() => void handleOpenGuestSchedule()}
        />
      )
    }

    if (screen === 'loading') {
      return hasBootSplash() ? null : <LotosSplash intro />
    }

    if (screen === 'home') {
      if (userRole === 'staff') {
        return (
          <StaffHomePage
            vkUserId={user.id}
            studioName={config?.studioName ?? 'Lotos Studio'}
            staffName={staffName}
            phoneDisplay={phoneDisplay}
            onLogout={handleLogout}
          />
        )
      }

      return (
        <HomePage
          vkUserId={user.id}
          clientName={clientName}
          studioName={config?.studioName ?? 'Lotos Studio'}
          phoneDisplay={phoneDisplay}
          vkGroupId={config?.vkGroupId}
          onOpenCabinet={() => setScreen('cabinet')}
          onOpenRecords={() => setScreen('records')}
          onOpenSchedule={() => setScreen('schedule')}
          onOpenSettings={() => setScreen('settings')}
        />
      )
    }

    if (screen === 'cabinet') {
      return (
        <CabinetPage
          vkUserId={user.id}
          avatarUrl={user.photo}
          studioName={config?.studioName ?? 'Lotos Studio'}
          onOpenRecords={() => setScreen('records')}
        />
      )
    }

    if (screen === 'schedule') {
      if (userRole === 'staff') {
        return (
          <StaffSchedulePage
            vkUserId={user.id}
            staffId={staffId}
            studioName={config?.studioName ?? 'Lotos Studio'}
            onBack={undefined}
          />
        )
      }

      return (
        <SchedulePage
          vkUserId={user.id}
          studioName={config?.studioName ?? 'Lotos Studio'}
          guestMode={guestSchedule}
          authenticated={authenticated}
          favoriteTrainerId={favoriteTrainerId}
          onBack={guestSchedule ? handleGuestScheduleBack : undefined}
          onAuthenticated={() => void handleAuthenticated()}
        />
      )
    }

    if (screen === 'records') {
      return (
        <RecordsPage
          vkUserId={user.id}
          studioName={config?.studioName ?? 'Lotos Studio'}
          onOpenSchedule={() => setScreen('schedule')}
        />
      )
    }

    if (screen === 'settings') {
      if (userRole === 'staff') {
        return <StaffSettingsPage vkUserId={user.id} />
      }

      return (
        <SettingsPage
          vkUserId={user.id}
          phoneDisplay={phoneDisplay}
          clientName={clientName}
          vkGroupId={config?.vkGroupId}
          onStartTour={() => setTourOpen(true)}
          onLogout={handleLogout}
        />
      )
    }

    return null
  }

  return (
    <LotosAppShell newYearTheme={newYearTheme}>
      {showTabShell ? (
        <AppTabShell
          activeTab={screen as AppTab}
          onNavigate={handleTabNavigate}
          tabs={tabsForRole}
        >
          {renderScreen()}
        </AppTabShell>
      ) : (
        renderScreen()
      )}
      {welcomeOpen && authenticated && userRole === 'client' && (
        <WelcomeBanner
          clientName={clientName}
          onClose={handleWelcomeClose}
        />
      )}
      {tourOpen && showTabShell && userRole === 'client' && (
        <AppTour tabs={tabsForRole} onStepChange={handleTourStep} onFinish={handleTourFinish} />
      )}
    </LotosAppShell>
  )
}

function hasBootSplash() {
  return Boolean(document.getElementById('lotos-boot'))
}

const BOOT_INTRO_MS = 4500
let bootHideTimer = 0

function introMinDuration() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return 0
  return BOOT_INTRO_MS
}

function dismissBootSplash() {
  const boot = document.getElementById('lotos-boot')
  if (!boot || boot.classList.contains('lotos-boot--hide') || bootHideTimer) return

  const startedAt = window.__lotosBootStartedAt ?? 0
  const wait = Math.max(0, introMinDuration() - (performance.now() - startedAt))

  bootHideTimer = window.setTimeout(() => {
    boot.classList.add('lotos-boot--hide')
    window.setTimeout(() => document.documentElement.classList.remove('lotos-booting'), 260)
    window.setTimeout(() => boot.remove(), 1000)
    window.setTimeout(() => document.documentElement.style.removeProperty('--lotos-intro-delay'), 2600)
  }, wait)
}

function App() {
  return (
    <LotosThemeProvider>
      <AppContent />
    </LotosThemeProvider>
  )
}

export default App
