import { useEffect } from 'react'
import { tapSuccess } from '../../vkBridge'
import './SuccessBurst.css'

type SuccessBurstProps = {
  petals?: boolean
}

const PETAL_COUNT = 10

export function SuccessBurst({ petals = true }: SuccessBurstProps) {
  useEffect(() => {
    tapSuccess()
  }, [])

  return (
    <div className="success-burst" aria-hidden="true">
      {petals &&
        Array.from({ length: PETAL_COUNT }, (_, index) => (
          <span
            key={index}
            className="success-burst__petal"
            style={{
              ['--angle' as string]: `${(360 / PETAL_COUNT) * index}deg`,
              ['--delay' as string]: `${(index % 3) * 40}ms`,
            }}
          />
        ))}
      <span className="success-burst__halo" />
      <svg className="success-burst__icon" viewBox="0 0 56 56" width="56" height="56">
        <circle className="success-burst__circle" cx="28" cy="28" r="26" />
        <path className="success-burst__check" d="M17 29.5l7.5 7.5L39.5 21" />
      </svg>
    </div>
  )
}
