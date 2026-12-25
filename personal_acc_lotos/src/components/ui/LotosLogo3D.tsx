import type { CSSProperties } from 'react'

const LAYERS = Array.from({ length: 10 }, (_, i) => 10 - i)

type LotosLogo3DProps = {
  className?: string
}

export function LotosLogo3D({ className = '' }: LotosLogo3DProps) {
  return (
    <div className={`li-logo ${className}`.trim()} aria-hidden="true">
      <div className="li-spin">
        <div className="li-float">
          {LAYERS.map((i) => (
            <span key={i} className="li-layer" style={{ '--i': i } as CSSProperties} />
          ))}
          <span className="li-face" />
          <span className="li-shine" />
        </div>
      </div>
    </div>
  )
}
