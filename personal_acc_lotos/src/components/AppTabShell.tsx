import { useEffect, useRef, type ReactNode } from 'react'
import { BottomNav, type AppTab } from './BottomNav'
import './BottomNav.css'

type AppTabShellProps = {
  activeTab: AppTab
  onNavigate: (tab: AppTab) => void
  children: ReactNode
  tabs?: AppTab[]
}

export function AppTabShell({ activeTab, onNavigate, children, tabs }: AppTabShellProps) {
  const skipEnter = useRef(true)
  const enterClass = skipEnter.current ? '' : ' lotos-page-enter'

  useEffect(() => {
    skipEnter.current = false
  }, [activeTab])

  return (
    <div className="app-tab-shell">
      <div key={activeTab} className={`app-tab-shell__content${enterClass}`}>
        {children}
      </div>
      <BottomNav active={activeTab} onSelect={onNavigate} tabs={tabs} />
    </div>
  )
}
