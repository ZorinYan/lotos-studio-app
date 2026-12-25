import { FormItem, Input, Snackbar } from '@vkontakte/vkui'
import { useEffect, useState } from 'react'
import {
  fetchBoot,
  fetchPublicConfig,
  setPassword,
  submitPhone,
  verifyPassword,
  type AuthStep,
  type AuthSessionPayload,
  type PublicConfig,
  type UserRole,
  type VerifyResponse,
} from '../api/auth'
import { setStaffPassword, verifyStaffPassword } from '../api/staff'
import { ApiError } from '../api/client'
import type { VkUser } from '../hooks/useVkApp'
import type { LegalDocId } from '../content/legal'
import { PrivacyConsent } from '../components/ui/PrivacyConsent'
import { LegalDocumentPage } from './LegalDocumentPage'
import { hasPrivacyConsent, rememberPrivacyConsent } from '../utils/privacyConsent'
import { buildVkGroupMessagesUrl, copyVkText, openVkUrl } from '../vkBridge'
import './AuthPage.css'

type FlowStep = 'phone' | 'forgotPassword' | AuthStep

const PASSWORD_RESET_MESSAGE =
  'Здравствуйте! Прошу сбросить пароль от личного кабинета «Мой Lotos».'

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
  const [passwordInput, setPasswordInput] = useState('')
  const [passwordConfirmInput, setPasswordConfirmInput] = useState('')
  const [verifiedPhone, setVerifiedPhone] = useState('')
  const [accountType, setAccountType] = useState<UserRole>('client')
  const [staffName, setStaffName] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(bootError ?? null)
  const [privacyAccepted, setPrivacyAccepted] = useState(() => hasPrivacyConsent())
  const [legalDoc, setLegalDoc] = useState<LegalDocId | null>(null)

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

  async function handlePhoneSubmit() {
    if (!privacyAccepted) {
      setError('Отметьте согласие с политикой конфиденциальности.')
      return
    }
    rememberPrivacyConsent()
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
      resetPasswordFields()
      setStep(result.step)
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.message
          : 'Не удалось проверить номер. Проверьте интернет и попробуйте ещё раз.'
      setError(message)
    } finally {
      setSubmitting(false)
    }
  }

  async function resolveStudioGroupId(): Promise<number | null> {
    if (config?.vkGroupId) return config.vkGroupId
    try {
      const publicConfig = await fetchPublicConfig()
      setConfig(publicConfig)
      return publicConfig.vkGroupId ?? null
    } catch {
      return null
    }
  }

  async function handleOpenStudioMessages() {
    setSubmitting(true)
    setError(null)
    try {
      const groupId = await resolveStudioGroupId()
      if (!groupId) {
        setError('Напишите в сообщения сообщества студии во ВКонтакте и попросите сбросить пароль.')
        return
      }
      await copyVkText(PASSWORD_RESET_MESSAGE)
      await openVkUrl(buildVkGroupMessagesUrl(groupId))
    } catch {
      setError('Не удалось открыть сообщения студии. Напишите в группу сами и попросите сбросить пароль.')
    } finally {
      setSubmitting(false)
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
        resetPasswordFields()
        setStep('setPassword')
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

  const isStaffFlow = accountType === 'staff'
  const formLocked = submitting || sessionChecking
  const greeting = vkUser.first_name
    ? `${vkUser.first_name}, добро пожаловать`
    : 'Добро пожаловать'
  const studioName = config?.studioName ?? 'Lotos Studio'

  if (legalDoc) {
    return <LegalDocumentPage doc={legalDoc} onBack={() => setLegalDoc(null)} />
  }

  return (
    <div className="auth-page">
      <div className="auth-page__hero lotos-reveal">
        <div className="auth-page__orb" aria-hidden="true" />
        <p className="auth-page__brand">Мой Lotos</p>
        <h1 className="auth-page__title">{greeting}</h1>
        <p className="auth-page__subtitle">
          Личный кабинет студии «{studioName}» — расписание, записи и абонемент.
        </p>
      </div>

      {step === 'phone' && (
        <form
          className="auth-page__card lotos-card lotos-reveal"
          onSubmit={(event) => {
            event.preventDefault()
            if (submitting || sessionChecking || !phoneInput.trim() || !privacyAccepted) {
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
              onChange={(event) => {
                if (formLocked) return
                setPhoneInput(event.target.value)
              }}
              disabled={formLocked}
              readOnly={sessionChecking}
            />
          </FormItem>
          <PrivacyConsent
            checked={privacyAccepted}
            disabled={formLocked}
            onChange={setPrivacyAccepted}
            onOpenDoc={setLegalDoc}
          />
          <button
            type="submit"
            className="lotos-btn lotos-btn--primary lotos-btn--stretched"
            disabled={submitting || sessionChecking || !phoneInput.trim() || !privacyAccepted}
          >
            {sessionChecking ? 'Подключаемся…' : submitting ? 'Проверяем…' : 'Продолжить'}
          </button>
          {onOpenSchedule && (
            <button
              type="button"
              className="lotos-btn lotos-btn--secondary lotos-btn--stretched auth-page__schedule-btn"
              disabled={formLocked}
              onClick={onOpenSchedule}
            >
              Смотреть расписание и записаться
            </button>
          )}
        </form>
      )}

      {step === 'password' && (
        <form
          className="auth-page__card lotos-card lotos-reveal"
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
              setError(null)
              setStep('forgotPassword')
            }}
          >
            {isStaffFlow ? 'Другой номер' : 'Забыли пароль?'}
          </button>
        </form>
      )}

      {step === 'forgotPassword' && (
        <section className="auth-page__card lotos-card lotos-reveal">
          <p className="auth-page__step">Сброс пароля</p>
          <h2 className="auth-page__section-title">Напишите в студию</h2>
          <p className="auth-page__hint">
            Чтобы сбросить пароль, напишите в личные сообщения группы студии во ВКонтакте
            и попросите сбросить пароль. После этого можно будет задать новый.
          </p>
          {error && (
            <p className="auth-page__hint auth-page__hint--error" role="alert">
              {error}
            </p>
          )}
          <button
            type="button"
            className="lotos-btn lotos-btn--primary lotos-btn--stretched"
            disabled={submitting}
            onClick={() => void handleOpenStudioMessages()}
          >
            {submitting ? 'Открываем…' : 'Написать в сообщения'}
          </button>
          <button
            type="button"
            className="lotos-btn lotos-btn--secondary lotos-btn--stretched auth-page__schedule-btn"
            disabled={submitting}
            onClick={() => {
              setError(null)
              setStep('password')
            }}
          >
            Назад
          </button>
        </section>
      )}

      {step === 'setPassword' && (
        <form
          className="auth-page__card lotos-card lotos-reveal"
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

      {error && step !== 'phone' && step !== 'forgotPassword' && (
        <Snackbar onClose={() => setError(null)} duration={5000}>
          {error}
        </Snackbar>
      )}
    </div>
  )
}
