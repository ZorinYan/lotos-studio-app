import { useEffect, useState } from 'react'

type CountUpProps = {
  /** Число или строка с числом внутри («12 300 ₽», «15%») — анимируется первое число. */
  value: number | string
  duration?: number
  delay?: number
}

const NUMBER_RE = /\d[\d\s\u00a0\u202f]*/

function parseTarget(value: number | string): { target: number; render: (n: number) => string } {
  if (typeof value === 'number') {
    return { target: value, render: (n) => String(n) }
  }
  const match = value.match(NUMBER_RE)
  if (!match) return { target: 0, render: () => value }
  const raw = match[0].trimEnd()
  const target = Number(raw.replace(/\D/g, ''))
  const grouped = /[\s\u00a0\u202f]/.test(raw)
  return {
    target,
    render: (n) => value.replace(raw, grouped ? n.toLocaleString('ru-RU') : String(n)),
  }
}

function prefersReducedMotion(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
}

export function CountUp({ value, duration = 1000, delay = 250 }: CountUpProps) {
  const { target, render } = parseTarget(value)
  const [current, setCurrent] = useState(() => (prefersReducedMotion() ? target : 0))

  useEffect(() => {
    if (prefersReducedMotion() || target === 0) {
      setCurrent(target)
      return
    }
    let frame = 0
    let start = 0
    const tick = (now: number) => {
      if (!start) start = now
      const t = Math.min(Math.max((now - start - delay) / duration, 0), 1)
      const eased = 1 - Math.pow(1 - t, 3)
      setCurrent(Math.round(target * eased))
      if (t < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [target, duration, delay])

  return <>{render(current)}</>
}
