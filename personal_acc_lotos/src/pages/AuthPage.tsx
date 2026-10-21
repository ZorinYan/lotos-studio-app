import { FormItem, Input, ScreenSpinner, Snackbar } from '@vkontakte/vkui'
import { useEffect, useState } from 'react'
import {
  fetchBoot,
  resetPasswordWithOtp,
  sendOtp,
  setPassword,
  submitPhone,
  verifyOtp,
  verifyPassword,
  type AuthStep,
  type AuthSessionPayload,
  type PhoneCheckResponse,
  type PublicConfig,
  type UserRole,
  type VerifyResponse,
} from '../api/auth'
import { setStaffPassword, verifyStaffPassword } from '../api/staff'
import { ApiError } from '../api/client'
import type { VkUser } from '../hooks/useVkApp'
import { buildVkGroupMessagesUrl, openVkUrl } from '../vkBridge'
import './AuthPage.css'

type FlowStep = 'phone' | AuthStep

type AuthPageProps = {
  vkUser: VkUser
  bootError: string | null
  initialConfig?: PublicConfig | null
  sessionChecking?: boolean
  onAuthenticated: (session?: AuthSessionPayload) => void | Promise<void>
  onOpenSchedule?: () => void
}

export function AuthPage({
  vkUser,
  bootError,
  initialConfig = null,
  sessionChecking = false,
  onAuthenticated,
  onOpenSchedule,
}: AuthPageProps) {
  const [step, setStep] = useState<FlowStep>('phone')
  const [submitting, setSubmitting] = useState(false)
  const [config, setConfig] = useState<PublicConfig | null>(initialConfig)
  const [phoneInput, setPhoneInput] = useState('')
  const [otpInput, setOtpInput] = useState('')
  const [passwordInput, setPasswordInput] = useState('')
  const [passwordConfirmInput, setPasswordConfirmInput] = useState('')
  const [verifiedPhone, setVerifiedPhone] = useState('')
  const [accountType, setAccountType] = useState<UserRole>('client')
  const [staffName, setStaffName] = useState<string | null>(null)
  const [needAllowMessages, setNeedAllowMessages] = useState(false)
  const [otpDevCode, setOtpDevCode] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(bootError ?? null)

  useEffect(() => {
    if (initialConfig) {
      setConfig(initialConfig)
    }
  }, [initialConfig])

  useEffect(() => {
    setError(bootError ?? null)
  }, [bootError])

  function resetPasswordFields() {
    setPasswordInput('')
    setPasswordConfirmInput('')
  }

  function applyOtpStep(result: PhoneCheckResponse) {
    setVerifiedPhone(result.phone)
    setNeedAllowMessages(Boolean(result.needAllowMessages))
    setOtpDevCode(result.otpDevCode ?? null)
    setOtpInput(result.otpDevCode ?? '')
    resetPasswordFields()
    setStep('otp')
  }

  async function handlePhoneSubmit() {
    setSubmitting(true)
    setError(null)
    try {
      const result = await submitPhone(vkUser.id, phoneInput)
      setVerifiedPhone(result.phone)
      setAccountType(result.accountType ?? 'client')
      setStaffName(result.staffName ?? null)
      if (result.step === 'authenticated') {
        await onAuthenticated({
          phone: result.phone,
          phoneDisplay: result.phoneDisplay ?? result.phone,
          clientName: result.clientName ?? null,
          role: 'client',
        })
        return
      }
      if (result.step === 'otp') {
        applyOtpStep(result)
        return
      }
      resetPasswordFields()
      setStep(result.step)
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.message
          : 'Не удалось проверить номер. Убедитесь, что API запущен (npm run dev:api).'
      setError(message)
    } finally {
      setSubmitting(false)
    }
  }

  async function handleOtpSubmit() {
    setSubmitting(true)
    setError(null)
    try {
      const result = await verifyOtp(vkUser.id, verifiedPhone, otpInput)
      if (result.needsPassword) {
        resetPasswordFields()
        setStep('setPassword')
      } else {
        await onAuthenticated(sessionFromVerify(result))
      }
    } catch (err) {
      if (err instanceof ApiError && err.code === 'session_expired') {
        setStep('phone')
        setVerifiedPhone('')
      }
      setError(err instanceof ApiError ? err.message : 'Не удалось подтвердить код')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleResendOtp() {
    setSubmitting(true)
    setError(null)
    try {
      const result = await sendOtp(vkUser.id, verifiedPhone)
      applyOtpStep(result)
      if (!result.needAllowMessages) {
        setError(null)
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Не удалось отправить код')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleForgotPassword() {
    setSubmitting(true)
    setError(null)
    try {
      const result = await resetPasswordWithOtp(vkUser.id, verifiedPhone)
      applyOtpStep(result)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Не удалось начать сброс пароля')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleOpenGroupChat() {
    const groupId = config?.vkGroupId
    if (!groupId) {
      setError('Не указан ID сообщества. Напишите студии в сообщения группы ВК.')
      return
    }
    try {
      await openVkUrl(buildVkGroupMessagesUrl(groupId))
    } catch {
      setError('Не удалось открыть чат. Напишите сообществу вручную в VK.')
    }
  }

  function sessionFromVerify(result: VerifyResponse): AuthSessionPayload {
    return {
      phone: result.phone,
      phoneDisplay: result.phoneDisplay,
      clientName: result.clientName ?? null,
    }
  }

  function sessionFromStaff(result: {
    phone: string
    phoneDisplay: string
    staffName: string
    staffId: number
    specialization?: string | null
    positionTitle?: string | null
  }): AuthSessionPayload {
    return {
      phone: result.phone,
      phoneDisplay: result.phoneDisplay,
      role: 'staff',
      staffName: result.staffName,
      staffId: result.staffId,
      specialization: result.specialization ?? null,
      positionTitle: result.positionTitle ?? null,
    }
  }

  async function handlePasswordSubmit() {
    setSubmitting(true)
    setError(null)
    try {
      if (accountType === 'staff') {
        const result = await verifyStaffPassword(vkUser.id, verifiedPhone, passwordInput)
        await onAuthenticated(sessionFromStaff(result))
        return
      }
      const result = await verifyPassword(vkUser.id, verifiedPhone, passwordInput)
      await onAuthenticated(sessionFromVerify(result))
    } catch (err) {
      if (err instanceof ApiError && err.code === 'password_not_set') {
        void handleForgotPassword()
        return
      }
      setError(err instanceof ApiError ? err.message : 'Не удалось проверить пароль')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleSetPasswordSubmit() {
    setSubmitting(true)
    setError(null)
    try {
      if (accountType === 'staff') {
        const result = await setStaffPassword(
          vkUser.id,
          verifiedPhone,
          passwordInput,
          passwordConfirmInput,
        )
        await onAuthenticated(sessionFromStaff(result))
        return
      }
      const result = await setPassword(
        vkUser.id,
        verifiedPhone,
        passwordInput,
        passwordConfirmInput,
      )
      await onAuthenticated(sessionFromVerify(result))
    } catch (err) {
      if (err instanceof ApiError && err.code === 'timeout') {
        try {
          const boot = await fetchBoot(vkUser.id)
          if (boot.auth.authenticated) {
            await onAuthenticated({
              phone: boot.auth.phone ?? verifiedPhone,
              phoneDisplay: boot.auth.phoneDisplay ?? verifiedPhone,
              clientName: boot.auth.clientName,
            })
            return
          }
        } catch {
          // пароль мог сохраниться, но boot недоступен
        }
      }
      setError(err instanceof ApiError ? err.message : 'Не удалось сохранить пароль')
    } finally {
      setSubmitting(false)
    }
  }

  if (submitting && step !== 'phone' && step !== 'otp') {
    return (
      <div className="auth-page">
        <div className="auth-page__hero">
          <ScreenSpinner />
        </div>
      </div>
    )
  }

  const isStaffFlow = accountType === 'staff'
  const greeting = vkUser.first_name
    ? `${vkUser.first_name}, добро пожаловать`
    : 'Добро пожаловать'
  const studioName = config?.studioName ?? 'Lotos Studio'

  return (
    <div className="auth-page">
      <div className="auth-page__hero">
        <div className="auth-page__orb" aria-hidden="true" />
        <p className="auth-page__brand">Мой Lotos</p>
        <h1 className="auth-page__title">{greeting}</h1>
        <p className="auth-page__subtitle">
          Личный кабинет студии «{studioName}» — расписание, записи и абонемент.
        </p>
      </div>

      {step === 'phone' && (
        <form
          className="auth-page__card lotos-card"
          onSubmit={(event) => {
            event.preventDefault()
            if (submitting || sessionChecking || !phoneInput.trim()) {
              return
            }
            void handlePhoneSubmit()
          }}
        >
          <p className="auth-page__step">Шаг 1</p>
          <h2 className="auth-page__section-title">Вход по номеру</h2>
          {sessionChecking && (
            <p className="auth-page__hint auth-page__hint--status">
              Проверяем сессию… Форма откроется через несколько секунд.
            </p>
          )}
          <p className="auth-page__hint">
            Введите телефон, указанный при записи в студию.
            {submitting ? ' Проверяем номер — это может занять до минуты.' : ''}
          </p>
          {error && (
            <p className="auth-page__hint auth-page__hint--error" role="alert">
              {error}
            </p>
          )}
          <FormItem top="Телефон" htmlFor="phone">
            <Input
              id="phone"
              type="tel"
              inputMode="tel"
              placeholder="8 999 123 45 67"
              value={phoneInput}
              onChange={(event) => setPhoneInput(event.target.value)}
              disabled={submitting}
            />
          </FormItem>
          <button
            type="submit"
            className="lotos-btn lotos-btn--primary lotos-btn--stretched"
            disabled={submitting || sessionChecking || !phoneInput.trim()}
          >
            {sessionChecking ? 'Подключаемся…' : submitting ? 'Проверяем…' : 'Продолжить'}
          </button>
          {onOpenSchedule && (
            <button
              type="button"
              className="lotos-btn lotos-btn--secondary lotos-btn--stretched auth-page__schedule-btn"
              disabled={submitting}
              onClick={onOpenSchedule}
            >
              Смотреть расписание и записаться
            </button>
          )}
        </form>
      )}

      {step === 'otp' && (
        <form
          className="auth-page__card lotos-card"
          onSubmit={(event) => {
            event.preventDefault()
            if (submitting || otpInput.trim().length !== 6) {
              return
            }
            void handleOtpSubmit()
          }}
        >
          <p className="auth-page__step">Шаг 2</p>
          <h2 className="auth-page__section-title">Код из сообщения VK</h2>
          {needAllowMessages ? (
            <p className="auth-page__hint">
              Напишите сообществу любое сообщение (например «Привет»), затем нажмите
              «Отправить код» — код придёт в этот же чат.
            </p>
          ) : (
            <p className="auth-page__hint">
              Мы отправили 6-значный код в личные сообщения сообщества «{studioName}».
            </p>
          )}
          {otpDevCode && (
            <p className="auth-page__hint auth-page__hint--status">
              Локальная разработка: код {otpDevCode}
            </p>
          )}
          {error && (
            <p className="auth-page__hint auth-page__hint--error" role="alert">
              {error}
            </p>
          )}
          {!needAllowMessages && (
            <FormItem top="Код" htmlFor="otp-code">
              <Input
                id="otp-code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                placeholder="123456"
                maxLength={6}
                value={otpInput}
                onChange={(event) =>
                  setOtpInput(event.target.value.replace(/\D/g, '').slice(0, 6))
                }
                disabled={submitting}
              />
            </FormItem>
          )}
          <div className="auth-page__actions">
            <button
              type="button"
              className="lotos-btn lotos-btn--secondary"
              disabled={submitting}
              onClick={() => {
                setStep('phone')
                setOtpInput('')
                setNeedAllowMessages(false)
                setOtpDevCode(null)
              }}
            >
              Назад
            </button>
            {!needAllowMessages && (
              <button
                type="submit"
                className="lotos-btn lotos-btn--primary"
                style={{ flex: 1 }}
                disabled={submitting || otpInput.trim().length !== 6}
              >
                {submitting ? 'Проверяем…' : 'Подтвердить'}
              </button>
            )}
          </div>
          {needAllowMessages && (
            <>
              <button
                type="button"
                className="lotos-btn lotos-btn--primary lotos-btn--stretched"
                disabled={submitting}
                onClick={() => void handleOpenGroupChat()}
              >
                Написать сообществу
              </button>
              <button
                type="button"
                className="lotos-btn lotos-btn--secondary lotos-btn--stretched auth-page__schedule-btn"
                disabled={submitting}
                onClick={() => void handleResendOtp()}
              >
                {submitting ? 'Отправляем…' : 'Я написал — отправить код'}
              </button>
            </>
          )}
          {!needAllowMessages && (
            <button
              type="button"
              className="auth-page__link-btn"
              disabled={submitting}
              onClick={() => void handleResendOtp()}
            >
              Отправить код ещё раз
            </button>
          )}
        </form>
      )}

      {step === 'password' && (
        <form
          className="auth-page__card lotos-card"
          onSubmit={(event) => {
            event.preventDefault()
            if (submitting || passwordInput.length < 6) {
              return
            }
            void handlePasswordSubmit()
          }}
        >
          <p className="auth-page__step">Шаг 2</p>
          <h2 className="auth-page__section-title">
            {isStaffFlow ? 'Пароль сотрудника' : 'Ваш пароль'}
          </h2>
          <p className="auth-page__hint">
            {isStaffFlow
              ? `Вход для ${staffName ?? 'сотрудника'}. Введите пароль кабинета сотрудника.`
              : 'Введите пароль, который вы задавали при первом входе.'}
          </p>
          <FormItem top="Пароль" htmlFor="login-password">
            <Input
              id="login-password"
              type="password"
              placeholder="Пароль"
              value={passwordInput}
              onChange={(event) => setPasswordInput(event.target.value)}
              disabled={submitting}
            />
          </FormItem>
          <div className="auth-page__actions">
            <button
              type="button"
              className="lotos-btn lotos-btn--secondary"
              disabled={submitting}
              onClick={() => {
                setStep('phone')
                resetPasswordFields()
              }}
            >
              Назад
            </button>
            <button
              type="submit"
              className="lotos-btn lotos-btn--primary"
              style={{ flex: 1 }}
              disabled={submitting || passwordInput.length < 6}
            >
              {submitting ? 'Входим…' : 'Войти'}
            </button>
          </div>
          <button
            type="button"
            className="auth-page__link-btn"
            disabled={submitting}
            onClick={() => {
              if (isStaffFlow) {
                setStep('phone')
                setAccountType('client')
                setStaffName(null)
                resetPasswordFields()
                return
              }
              void handleForgotPassword()
            }}
          >
            {isStaffFlow ? 'Другой номер' : 'Забыли пароль? Получить код в VK'}
          </button>
        </form>
      )}

      {step === 'setPassword' && (
        <form
          className="auth-page__card lotos-card"
          onSubmit={(event) => {
            event.preventDefault()
            if (
              submitting
              || passwordInput.length < 6
              || passwordConfirmInput.length < 6
            ) {
              return
            }
            void handleSetPasswordSubmit()
          }}
        >
          <p className="auth-page__step">{isStaffFlow ? 'Первый вход' : 'Регистрация'}</p>
          <h2 className="auth-page__section-title">
            {isStaffFlow ? 'Пароль для кабинета сотрудника' : 'Придумайте пароль'}
          </h2>
          <p className="auth-page__hint">
            {isStaffFlow
              ? `Задайте пароль для ${staffName ?? 'сотрудника'}. Он понадобится при следующих входах.`
              : 'Задайте пароль для следующих входов. Минимум 6 символов.'}
          </p>
          <FormItem top="Пароль" htmlFor="new-password">
            <Input
              id="new-password"
              type="password"
              placeholder="Не короче 6 символов"
              value={passwordInput}
              onChange={(event) => setPasswordInput(event.target.value)}
              disabled={submitting}
            />
          </FormItem>
          <FormItem top="Повторите пароль" htmlFor="new-password-confirm">
            <Input
              id="new-password-confirm"
              type="password"
              placeholder="Ещё раз"
              value={passwordConfirmInput}
              onChange={(event) => setPasswordConfirmInput(event.target.value)}
              disabled={submitting}
            />
          </FormItem>
          <button
            type="submit"
            className="lotos-btn lotos-btn--primary lotos-btn--stretched"
            disabled={
              submitting
              || passwordInput.length < 6
              || passwordConfirmInput.length < 6
            }
          >
            {submitting ? 'Сохраняем…' : 'Сохранить и войти'}
          </button>
        </form>
      )}

      {error && step !== 'phone' && step !== 'otp' && (
        <Snackbar onClose={() => setError(null)} duration={5000}>
          {error}
        </Snackbar>
      )}
    </div>
  )
}
