import {
  Icon24CalendarOutline,
  Icon24Home,
  Icon24List,
  Icon24Settings,
  Icon24UserCircleOutline,
} from '@vkontakte/icons'
import type { CSSProperties } from 'react'
import { useNewYearTheme } from '../hooks/useNewYearTheme'
import { tapSelection } from '../vkBridge'
import { NavSnowCap, NavStar } from './NewYearDecor'
import './BottomNav.css'

export type AppTab = 'home' | 'schedule' | 'cabinet' | 'records' | 'settings'

type BottomNavProps = {
  active: AppTab
  onSelect: (tab: AppTab) => void
  tabs?: AppTab[]
}

const TABS: { id: AppTab; label: string }[] = [
  { id: 'home', label: 'Главная' },
  { id: 'schedule', label: 'Расписание' },
  { id: 'cabinet', label: 'ЛК' },
  { id: 'records', label: 'Записи' },
  { id: 'settings', label: 'Настройки' },
]

const NAV_ICON_PROPS = {
  className: 'bottom-nav__icon',
  width: 24,
  height: 24,
  'aria-hidden': true as const,
}

function TabIcon({ tab }: { tab: AppTab }) {
  switch (tab) {
    case 'home':
      return <Icon24Home {...NAV_ICON_PROPS} />
    case 'schedule':
      return <Icon24CalendarOutline {...NAV_ICON_PROPS} />
    case 'cabinet':
      return <Icon24UserCircleOutline {...NAV_ICON_PROPS} />
    case 'records':
      return <Icon24List {...NAV_ICON_PROPS} />
    case 'settings':
      return <Icon24Settings {...NAV_ICON_PROPS} />
  }
}

export function BottomNav({ active, onSelect, tabs }: BottomNavProps) {
  const visibleTabs = tabs ? TABS.filter((t) => tabs.includes(t.id)) : TABS
  const activeIndex = visibleTabs.findIndex((t) => t.id === active)
  const festive = useNewYearTheme()
  return (
    <nav
      className={`bottom-nav${festive ? ' bottom-nav--festive' : ''}`}
      aria-label="Основное меню"
      style={{ ['--tabs-count']: visibleTabs.length, ['--active-index']: activeIndex } as CSSProperties}
    >
      {festive && <NavSnowCap />}
      {activeIndex >= 0 && (
        <span className="bottom-nav__indicator" aria-hidden="true">
          <span key={active} className="bottom-nav__indicator-blob" />
        </span>
      )}
      {visibleTabs.map(({ id, label }) => {
        const isActive = active === id
        return (
          <button
            key={id}
            type="button"
            className={`bottom-nav__item${isActive ? ' bottom-nav__item--active' : ''}`}
            aria-current={isActive ? 'page' : undefined}
            data-tour-tab={id}
            onClick={() => {
              if (!isActive) tapSelection()
              onSelect(id)
            }}
          >
            <TabIcon tab={id} />
            {festive && isActive && <NavStar key={id} />}
            <span className="bottom-nav__label">{label}</span>
          </button>
        )
      })}
    </nav>
  )
}
