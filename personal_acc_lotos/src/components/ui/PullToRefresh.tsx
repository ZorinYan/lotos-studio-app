import { useEffect, useRef, type ReactNode } from 'react'
import { tapSelection } from '../../vkBridge'
import { LotosMark } from './LotosMark'
import './PullToRefresh.css'

type PullToRefreshProps = {
  onRefresh: () => Promise<void>
  refreshing?: boolean
  disabled?: boolean
  children: ReactNode
}

const THRESHOLD = 64
const MAX_PULL = 112
const REFRESH_HOLD = 52

function rubberBand(delta: number): number {
  if (delta <= 0) return 0
  // Сопротивление растёт с дистанцией — мягкий «резиновый» ход.
  const damped = delta * 0.42
  return MAX_PULL * (1 - Math.exp(-damped / (MAX_PULL * 0.72)))
}

function findScrollParent(node: HTMLElement | null): HTMLElement | Window {
  let current = node
  while (current && current !== document.body) {
    const style = window.getComputedStyle(current)
    const overflowY = style.overflowY
    if (
      (overflowY === 'auto' || overflowY === 'scroll' || overflowY === 'overlay')
      && current.scrollHeight > current.clientHeight + 1
    ) {
      return current
    }
    current = current.parentElement
  }
  return window
}

function getScrollTop(target: HTMLElement | Window): number {
  if (target === window) {
    return window.scrollY || document.documentElement.scrollTop || 0
  }
  return (target as HTMLElement).scrollTop
}

export function PullToRefresh({
  onRefresh,
  refreshing = false,
  disabled = false,
  children,
}: PullToRefreshProps) {
  const rootRef = useRef<HTMLDivElement>(null)
  const trackRef = useRef<HTMLDivElement>(null)
  const indicatorRef = useRef<HTMLDivElement>(null)
  const spinnerRef = useRef<HTMLSpanElement>(null)

  const startYRef = useRef(0)
  const pullingRef = useRef(false)
  const armedRef = useRef(false)
  const distanceRef = useRef(0)
  const refreshingRef = useRef(refreshing)
  const disabledRef = useRef(disabled)
  const onRefreshRef = useRef(onRefresh)
  const rafRef = useRef(0)

  useEffect(() => {
    refreshingRef.current = refreshing
    disabledRef.current = disabled
    onRefreshRef.current = onRefresh
  }, [disabled, onRefresh, refreshing])

  useEffect(() => {
    const track = trackRef.current
    const indicator = indicatorRef.current
    if (!track || !indicator) return

    if (refreshing) {
      distanceRef.current = REFRESH_HOLD
      track.style.transition = 'transform 0.35s cubic-bezier(0.22, 1, 0.36, 1)'
      indicator.style.transition = 'opacity 0.25s ease, transform 0.35s cubic-bezier(0.22, 1, 0.36, 1)'
      track.style.transform = `translate3d(0, ${REFRESH_HOLD}px, 0)`
      indicator.style.opacity = '1'
      indicator.style.transform = 'translate3d(-50%, 0, 0) scale(1)'
      if (spinnerRef.current) {
        spinnerRef.current.style.transform = ''
        spinnerRef.current.style.setProperty('--p', '1')
        spinnerRef.current.classList.add('pull-to-refresh__spinner--spin')
      }
    } else if (!pullingRef.current) {
      distanceRef.current = 0
      track.style.transition = 'transform 0.4s cubic-bezier(0.22, 1, 0.36, 1)'
      indicator.style.transition = 'opacity 0.28s ease, transform 0.4s cubic-bezier(0.22, 1, 0.36, 1)'
      track.style.transform = 'translate3d(0, 0, 0)'
      indicator.style.opacity = '0'
      indicator.style.transform = 'translate3d(-50%, -8px, 0) scale(0.86)'
      if (spinnerRef.current) {
        spinnerRef.current.classList.remove('pull-to-refresh__spinner--spin')
      }
    }
  }, [refreshing])

  useEffect(() => {
    const root = rootRef.current
    if (!root) return

    const paint = (distance: number, withTransition: boolean) => {
      const track = trackRef.current
      const indicator = indicatorRef.current
      const spinner = spinnerRef.current
      if (!track || !indicator) return

      const progress = Math.min(distance / THRESHOLD, 1)
      track.style.transition = withTransition
        ? 'transform 0.4s cubic-bezier(0.22, 1, 0.36, 1)'
        : 'none'
      indicator.style.transition = withTransition
        ? 'opacity 0.28s ease, transform 0.4s cubic-bezier(0.22, 1, 0.36, 1)'
        : 'none'
      track.style.transform = `translate3d(0, ${distance}px, 0)`
      indicator.style.opacity = String(Math.min(progress * 1.15, 1))
      indicator.style.transform = `translate3d(-50%, 0, 0) scale(${0.86 + progress * 0.14})`

      if (spinner) {
        const ready = progress >= 1
        spinner.style.setProperty('--p', String(progress))
        spinner.style.transform = `scale(${0.72 + progress * 0.28}) rotate(${(1 - progress) * -40}deg)`
        if (ready && !spinner.classList.contains('pull-to-refresh__spinner--ready')) {
          tapSelection()
        }
        spinner.classList.toggle('pull-to-refresh__spinner--ready', ready)
      }
    }

    const settle = (to: number) => {
      distanceRef.current = to
      paint(to, true)
    }

    const onTouchStart = (event: TouchEvent) => {
      if (disabledRef.current || refreshingRef.current) return
      if (event.touches.length !== 1) return

      const scrollParent = findScrollParent(event.target as HTMLElement | null)
      if (getScrollTop(scrollParent) > 1) {
        armedRef.current = false
        pullingRef.current = false
        return
      }

      startYRef.current = event.touches[0].clientY
      armedRef.current = true
      pullingRef.current = false
      distanceRef.current = 0
    }

    const onTouchMove = (event: TouchEvent) => {
      if (!armedRef.current || disabledRef.current || refreshingRef.current) return
      if (event.touches.length !== 1) return

      const currentY = event.touches[0].clientY
      const rawDelta = currentY - startYRef.current

      if (!pullingRef.current) {
        if (rawDelta < 8) return
        const scrollParent = findScrollParent(event.target as HTMLElement | null)
        if (getScrollTop(scrollParent) > 1) {
          armedRef.current = false
          return
        }
        pullingRef.current = true
      }

      if (rawDelta <= 0) {
        if (distanceRef.current > 0) {
          distanceRef.current = 0
          paint(0, false)
        }
        return
      }

      event.preventDefault()
      const next = rubberBand(rawDelta)
      distanceRef.current = next

      cancelAnimationFrame(rafRef.current)
      rafRef.current = requestAnimationFrame(() => paint(next, false))
    }

    const onTouchEnd = () => {
      if (!armedRef.current) return
      armedRef.current = false

      const wasPulling = pullingRef.current
      const distance = distanceRef.current
      pullingRef.current = false
      cancelAnimationFrame(rafRef.current)

      if (!wasPulling || disabledRef.current || refreshingRef.current) {
        settle(0)
        return
      }

      if (distance >= THRESHOLD) {
        settle(REFRESH_HOLD)
        if (spinnerRef.current) {
          spinnerRef.current.classList.add('pull-to-refresh__spinner--spin')
        }
        void onRefreshRef.current()
        return
      }

      settle(0)
    }

    root.addEventListener('touchstart', onTouchStart, { passive: true })
    root.addEventListener('touchmove', onTouchMove, { passive: false })
    root.addEventListener('touchend', onTouchEnd)
    root.addEventListener('touchcancel', onTouchEnd)

    return () => {
      cancelAnimationFrame(rafRef.current)
      root.removeEventListener('touchstart', onTouchStart)
      root.removeEventListener('touchmove', onTouchMove)
      root.removeEventListener('touchend', onTouchEnd)
      root.removeEventListener('touchcancel', onTouchEnd)
    }
  }, [])

  return (
    <div ref={rootRef} className="pull-to-refresh">
      <div ref={indicatorRef} className="pull-to-refresh__indicator" aria-hidden="true">
        <span ref={spinnerRef} className="pull-to-refresh__spinner">
          <span className="pull-to-refresh__ring" />
          <LotosMark size={21} bloom={false} className="pull-to-refresh__lotus" />
          <LotosMark
            size={21}
            bloom={false}
            className="pull-to-refresh__lotus pull-to-refresh__lotus--fill"
          />
        </span>
      </div>
      <div ref={trackRef} className="pull-to-refresh__track">
        {children}
      </div>
    </div>
  )
}
