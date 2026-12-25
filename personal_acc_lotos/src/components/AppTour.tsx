import {
  Icon24CalendarOutline,
  Icon24Home,
  Icon24List,
  Icon24Settings,
  Icon24UserCircleOutline,
} from '@vkontakte/icons'
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type TouchEvent,
} from 'react'
import { createPortal } from 'react-dom'
import { tapSelection, tapSuccess } from '../vkBridge'
import type { AppTab } from './BottomNav'
import './AppTour.css'

type AppTourProps = {
  tabs: AppTab[]
  onStepChange: (tab: AppTab) => void
  onFinish: () => void
}

type TourStep = {
  tab: AppTab
  icon: ReactNode
  eyebrow: string
  title: string
  text: string
  features: string[]
}

type SpotRect = { left: number; top: number; width: number; height: number }

const STEPS: TourStep[] = [
  {
    tab: 'home',
    icon: <Icon24Home />,
    eyebrow: 'Ваш день в студии',
    title: 'Главная',
    text: 'Открываете приложение — и сразу видно, что у вас дальше.',
    features: [
      'Ближайшее занятие и абонемент',
      'Ваш ритм практики и подборка занятий',
      '«Записаться снова» в одно касание',
    ],
  },
  {
    tab: 'schedule',
    icon: <Icon24CalendarOutline />,
    eyebrow: 'Запись на занятия',
    title: 'Расписание',
    text: 'Выберите день, тренера или направление и запишитесь в пару касаний.',
    features: [
      'Занятия на две недели вперёд',
      'Фильтры по тренеру и направлению',
      'Свободные места видны сразу',
    ],
  },
  {
    tab: 'cabinet',
    icon: <Icon24UserCircleOutline />,
    eyebrow: 'Ваш профиль',
    title: 'Личный кабинет',
    text: 'Всё о вашей практике в студии собрано в одном месте.',
    features: [
      'Абонементы и остаток занятий',
      'Активность и ваш ритм практики',
      'Ближайшие записи и история визитов',
    ],
  },
  {
    tab: 'records',
    icon: <Icon24List />,
    eyebrow: 'Мои занятия',
    title: 'Записи',
    text: 'Предстоящие и прошедшие занятия — с управлением прямо отсюда.',
    features: [
      'Перенос записи на другое время',
      'Отмена, если планы поменялись',
      'Прошедшие занятия',
    ],
  },
  {
    tab: 'settings',
    icon: <Icon24Settings />,
    eyebrow: 'Под себя',
    title: 'Настройки',
    text: 'Настройте приложение и пишите в студию, если что-то нужно.',
    features: [
      'Любимый тренер для быстрого фильтра',
      'Тёмная тема',
      'Ответы на вопросы и связь со студией',
    ],
  },
]

const LEAVE_MS = 380
const SPOT_PAD = 3
const TRACK_MS = 700
const SWIPE_PX = 48
const CARD_MAX_WIDTH = 400
const CARD_SIDE_GAP = 12
const ARROW_EDGE = 30

function measureTab(tab: AppTab): SpotRect | null {
  const el = document.querySelector<HTMLElement>(`.bottom-nav [data-tour-tab="${tab}"]`)
  if (!el) return null
  const r = el.getBoundingClientRect()
  if (r.width === 0) return null
  return {
    left: r.left - SPOT_PAD,
    top: r.top - SPOT_PAD,
    width: r.width + SPOT_PAD * 2,
    height: r.height + SPOT_PAD * 2,
  }
}

export function AppTour({ tabs, onStepChange, onFinish }: AppTourProps) {
  const steps = useMemo(() => STEPS.filter((s) => tabs.includes(s.tab)), [tabs])
  const [index, setIndex] = useState(0)
  const [direction, setDirection] = useState<'next' | 'prev'>('next')
  const [rect, setRect] = useState<SpotRect | null>(null)
  const [viewport, setViewport] = useState(() => ({
    width: document.documentElement.clientWidth,
    height: window.innerHeight,
  }))
  const [leaving, setLeaving] = useState(false)
  const leavingRef = useRef(false)
  const touchX = useRef<number | null>(null)

  const step = steps[index]
  const isLast = index === steps.length - 1

  const finish = useCallback(
    (completed: boolean) => {
      if (leavingRef.current) return
      leavingRef.current = true
      if (completed) tapSuccess()
      else tapSelection()
      setLeaving(true)
      window.setTimeout(onFinish, LEAVE_MS)
    },
    [onFinish],
  )

  const go = useCallback(
    (delta: 1 | -1) => {
      if (leavingRef.current) return
      if (delta === 1 && isLast) {
        finish(true)
        return
      }
      const next = index + delta
      if (next < 0 || next >= steps.length) return
      tapSelection()
      setDirection(delta === 1 ? 'next' : 'prev')
      setIndex(next)
    },
    [finish, index, isLast, steps.length],
  )

  useEffect(() => {
    if (step) onStepChange(step.tab)
  }, [onStepChange, step])

  // Навбар и страница перестраиваются после смены вкладки — какое-то время следим за пунктом.
  useLayoutEffect(() => {
    if (!step) return
    let frame = 0
    const started = performance.now()
    const track = () => {
      const next = measureTab(step.tab)
      if (next) setRect(next)
      setViewport({ width: document.documentElement.clientWidth, height: window.innerHeight })
      if (performance.now() - started < TRACK_MS) {
        frame = window.requestAnimationFrame(track)
      }
    }
    track()
    window.addEventListener('resize', track)
    return () => {
      window.cancelAnimationFrame(frame)
      window.removeEventListener('resize', track)
    }
  }, [step])

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'ArrowRight' || event.key === 'Enter') go(1)
      else if (event.key === 'ArrowLeft') go(-1)
      else if (event.key === 'Escape') finish(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [finish, go])

  if (!step) return null

  const cardWidth = Math.min(viewport.width - CARD_SIDE_GAP * 2, CARD_MAX_WIDTH)
  const cardLeft = (viewport.width - cardWidth) / 2
  const arrowX = rect
    ? Math.min(Math.max(rect.left + rect.width / 2 - cardLeft, ARROW_EDGE), cardWidth - ARROW_EDGE)
    : cardWidth / 2
  const cardBottom = rect ? viewport.height - rect.top + 18 : 120

  function onTouchStart(event: TouchEvent) {
    touchX.current = event.touches[0]?.clientX ?? null
  }

  function onTouchEnd(event: TouchEvent) {
    if (touchX.current == null) return
    const dx = (event.changedTouches[0]?.clientX ?? touchX.current) - touchX.current
    touchX.current = null
    if (dx <= -SWIPE_PX) go(1)
    else if (dx >= SWIPE_PX) go(-1)
  }

  return createPortal(
    <div
      className={`app-tour${leaving ? ' app-tour--leaving' : ''}${rect ? '' : ' app-tour--dim'}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="app-tour-title"
    >
      <div className="app-tour__catcher" aria-hidden="true" />

      {rect && (
        <button
          type="button"
          className="app-tour__spot"
          style={{ left: rect.left, top: rect.top, width: rect.width, height: rect.height }}
          aria-label={isLast ? 'Завершить обучение' : 'Следующий шаг'}
          onClick={() => go(1)}
        >
          <span key={index} className="app-tour__spot-pulse" aria-hidden="true" />
        </button>
      )}

      <div
        className="app-tour__card"
        style={{ bottom: cardBottom, width: cardWidth, left: cardLeft } as CSSProperties}
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
      >
        <span className="app-tour__border" aria-hidden="true" />
        <span className="app-tour__glow" aria-hidden="true" />
        <span className="app-tour__arrow" style={{ left: arrowX }} aria-hidden="true" />

        <div className="app-tour__top">
          <span className="app-tour__count">
            Знакомство · {index + 1} из {steps.length}
          </span>
          {!isLast && (
            <button type="button" className="app-tour__skip" onClick={() => finish(false)}>
              Пропустить
            </button>
          )}
        </div>

        <div key={index} className={`app-tour__body app-tour__body--${direction}`}>
          <div className="app-tour__head">
            <span className="app-tour__icon" aria-hidden="true">
              {step.icon}
            </span>
            <div className="app-tour__heading">
              <p className="app-tour__eyebrow">{step.eyebrow}</p>
              <h2 id="app-tour-title" className="app-tour__title">
                {step.title}
              </h2>
            </div>
          </div>

          <p className="app-tour__text">{step.text}</p>

          <ul className="app-tour__features">
            {step.features.map((feature, i) => (
              <li key={feature} style={{ '--i': i } as CSSProperties}>
                {feature}
              </li>
            ))}
          </ul>
        </div>

        <div className="app-tour__footer">
          <div className="app-tour__dots" aria-hidden="true">
            {steps.map((s, i) => (
              <span
                key={s.tab}
                className={`app-tour__dot${i === index ? ' app-tour__dot--active' : ''}${
                  i < index ? ' app-tour__dot--done' : ''
                }`}
              />
            ))}
          </div>
          <div className="app-tour__actions">
            {index > 0 && (
              <button type="button" className="app-tour__back" onClick={() => go(-1)}>
                Назад
              </button>
            )}
            <button type="button" className="app-tour__next" onClick={() => go(1)}>
              <span>{isLast ? 'Всё понятно' : 'Далее'}</span>
              {isLast && <i aria-hidden="true" />}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  )
}
