import type { CSSProperties } from 'react'
import { pickBootPhrase } from '../../content/bootPhrases'
import { LotosLogo3D } from './LotosLogo3D'

type LotosSplashProps = {
  label?: string
  intro?: boolean
}

const LETTERS = ['L', 'O', 'T', 'O', 'S']
const RIPPLES = ['1.05s', '2.25s', '3.45s']
const DUST = [
  ['8%', '3px', '9s', '0.4s', '20px'],
  ['17%', '2px', '12s', '1.6s', '-14px'],
  ['26%', '4px', '10s', '0.9s', '26px'],
  ['35%', '2px', '13s', '2.4s', '-10px'],
  ['44%', '3px', '11s', '0.2s', '16px'],
  ['53%', '5px', '14s', '1.2s', '-24px'],
  ['61%', '2px', '9.5s', '2.9s', '12px'],
  ['70%', '3px', '12.5s', '0.6s', '-18px'],
  ['78%', '4px', '10.5s', '1.9s', '22px'],
  ['86%', '2px', '13.5s', '0.1s', '-12px'],
  ['93%', '3px', '11.5s', '2.2s', '10px'],
  ['22%', '2px', '15s', '3.4s', '30px'],
  ['66%', '2px', '16s', '3.8s', '-28px'],
  ['48%', '3px', '12s', '4.4s', '8px'],
]

export function LotosSplash({ label = pickBootPhrase(), intro = false }: LotosSplashProps) {
  return (
    <div
      className={`lotos-splash${intro ? '' : ' lotos-splash--connect'}`}
      role="status"
      aria-live="polite"
    >
      <span className="li-aurora li-aurora--a" aria-hidden="true" />
      <span className="li-aurora li-aurora--b" aria-hidden="true" />
      <span className="li-aurora li-aurora--c" aria-hidden="true" />
      <span className="li-grain" aria-hidden="true" />
      <div className="li-dust" aria-hidden="true">
        {DUST.map(([x, s, d, w, dx]) => (
          <span key={`${x}${w}`} style={{ '--x': x, '--s': s, '--d': d, '--w': w, '--dx': dx } as CSSProperties} />
        ))}
      </div>

      <div className="li-stage" aria-hidden="true">
        <span className="li-rays" />
        <span className="li-glow" />
        {RIPPLES.map((w) => (
          <span key={w} className="li-ripple" style={{ '--w': w } as CSSProperties} />
        ))}
        <span className="li-burst" />
        <span className="li-burst li-burst--late" />
        <div className="li-reflect">
          <i />
        </div>
        <LotosLogo3D />
      </div>

      <div className="li-copy">
        <p className="li-word" aria-label="Lotos">
          {LETTERS.map((letter, i) => (
            <span key={i} aria-hidden="true" style={{ '--i': i } as CSSProperties}>
              {letter}
            </span>
          ))}
        </p>
        <p className="li-label">{label}</p>
        <div className="li-bar" aria-hidden="true">
          <span />
        </div>
      </div>
    </div>
  )
}
