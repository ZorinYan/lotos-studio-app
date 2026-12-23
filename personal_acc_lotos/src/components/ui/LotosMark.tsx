import './LotosMark.css'

type LotosMarkProps = {
  size?: number
  bloom?: boolean
  className?: string
}

const ASPECT = 680 / 423

export function LotosMark({ size = 56, bloom = true, className = '' }: LotosMarkProps) {
  const height = size
  const width = Math.round(size * ASPECT)

  return (
    <span
      className={`lotos-mark${bloom ? ' lotos-mark--bloom' : ''} ${className}`.trim()}
      style={{ width, height }}
      aria-hidden="true"
    />
  )
}
