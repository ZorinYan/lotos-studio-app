import type { CSSProperties } from 'react'
import './NewYearAtmosphere.css'

type Flake = {
  x: number
  size: number
  duration: number
  delay: number
  sway: number
  swayDuration: number
  opacity: number
}

function seeded(seed: number) {
  let value = seed
  return () => {
    value = (value * 16807) % 2147483647
    return (value - 1) / 2147483646
  }
}

function buildFlakes(
  count: number,
  seed: number,
  size: [number, number],
  duration: [number, number],
  opacity: [number, number],
): Flake[] {
  const random = seeded(seed)
  const pick = ([min, max]: [number, number]) => min + random() * (max - min)
  return Array.from({ length: count }, () => {
    const flakeDuration = pick(duration)
    return {
      x: random() * 100,
      size: pick(size),
      duration: flakeDuration,
      delay: -random() * flakeDuration,
      sway: 8 + random() * 22,
      swayDuration: 3 + random() * 4,
      opacity: pick(opacity),
    }
  })
}

const FAR = buildFlakes(26, 11, [1.4, 2.6], [20, 30], [0.35, 0.6])
const MID = buildFlakes(18, 23, [3, 4.6], [13, 19], [0.6, 0.85])
const NEAR = buildFlakes(6, 37, [7, 10], [9, 13], [0.28, 0.42])
const CRYSTALS = buildFlakes(6, 53, [11, 17], [16, 24], [0.55, 0.8])

function flakeStyle(flake: Flake): CSSProperties {
  return {
    '--x': `${flake.x}%`,
    '--s': `${flake.size}px`,
    '--d': `${flake.duration}s`,
    '--w': `${flake.delay}s`,
    '--sx': `${flake.sway}px`,
    '--sd': `${flake.swayDuration}s`,
    '--o': flake.opacity,
  } as CSSProperties
}

function SnowLayer({ flakes, layer }: { flakes: Flake[]; layer: string }) {
  return (
    <>
      {flakes.map((flake, index) => (
        <span key={index} className={`ny-flake ny-flake--${layer}`} style={flakeStyle(flake)}>
          <span className="ny-flake__body" />
        </span>
      ))}
    </>
  )
}

function Crystal() {
  return (
    <svg className="ny-flake__crystal" viewBox="-12 -12 24 24" aria-hidden="true">
      {[0, 60, 120].map((angle) => (
        <g key={angle} transform={`rotate(${angle})`}>
          <path d="M0 -10.5 V10.5" />
          <path d="M0 -6.5 L-2.6 -9 M0 -6.5 L2.6 -9 M0 6.5 L-2.6 9 M0 6.5 L2.6 9" />
          <path d="M0 -2.8 L-1.6 -4.4 M0 -2.8 L1.6 -4.4 M0 2.8 L-1.6 4.4 M0 2.8 L1.6 4.4" />
        </g>
      ))}
      <circle r="1.3" />
    </svg>
  )
}

const BULB_COLORS = ['#ffcf73', '#ff8fa6', '#fff2d9', '#e04a63', '#8fe0b8', '#ffd9a0']
const SWAG_T = [0.12, 0.31, 0.5, 0.69, 0.88]
const SWAG_WIDTH = 100
const ANCHOR_Y = 3
const SWAG_CONTROL_Y = 25
const SWAGS = [0, 1, 2, 3]

function swagY(t: number) {
  return ANCHOR_Y * (1 - t) ** 2 + 2 * SWAG_CONTROL_Y * (1 - t) * t + ANCHOR_Y * t ** 2
}

function swagPath(index: number) {
  const x0 = index * SWAG_WIDTH
  return `M${x0} ${ANCHOR_Y} Q ${x0 + SWAG_WIDTH / 2} ${SWAG_CONTROL_Y} ${x0 + SWAG_WIDTH} ${ANCHOR_Y}`
}

const BULBS = SWAGS.flatMap((swag) =>
  SWAG_T.map((t, i) => {
    const order = swag * SWAG_T.length + i
    return {
      key: order,
      x: swag * SWAG_WIDTH + t * SWAG_WIDTH,
      y: swagY(t),
      color: BULB_COLORS[order % BULB_COLORS.length],
      tilt: [-12, 9, -5, 11, -8][i],
      swayDelay: `${-(order * 0.37) % 3.4}s`,
      swayDuration: `${3.2 + (order % 4) * 0.45}s`,
      twinkleDelay: `${-((order * 0.53) % 2.6)}s`,
      twinkleDuration: `${2.2 + (order % 3) * 0.7}s`,
    }
  }),
)

function Sprig({ x }: { x: number }) {
  return (
    <g className="ny-sprig" transform={`translate(${x} ${ANCHOR_Y})`}>
      <path d="M0 0 L-9 -1 M0 0 L-7 4 M0 0 L9 -1 M0 0 L7 4 M0 0 L-4 6.5 M0 0 L4 6.5 M0 0 L0 -3" />
      <circle className="ny-sprig__berry" cx="-1.6" cy="1.8" r="1.7" />
      <circle className="ny-sprig__berry" cx="1.7" cy="2.3" r="1.5" />
      <circle className="ny-sprig__berry ny-sprig__berry--gold" cx="0" cy="-0.6" r="1.3" />
    </g>
  )
}

export function NewYearAtmosphere() {
  return (
    <>
      <div className="ny-atmosphere" aria-hidden="true">
        <div className="ny-frost" />
        <div className="ny-snow">
          <SnowLayer flakes={FAR} layer="far" />
          <SnowLayer flakes={MID} layer="mid" />
          {CRYSTALS.map((flake, index) => (
            <span key={index} className="ny-flake ny-flake--crystal" style={flakeStyle(flake)}>
              <span className="ny-flake__body">
                <Crystal />
              </span>
            </span>
          ))}
          <SnowLayer flakes={NEAR} layer="near" />
        </div>
      </div>

      <svg className="ny-garland" viewBox="0 0 400 46" aria-hidden="true">
        <defs>
          <linearGradient id="ny-cap" x1="0" x2="1">
            <stop offset="0" stopColor="#8a6a3c" />
            <stop offset="0.45" stopColor="#f2d79b" />
            <stop offset="1" stopColor="#7a5a30" />
          </linearGradient>
          <radialGradient id="ny-glass-shade" cx="0.35" cy="0.3" r="0.8">
            <stop offset="0" stopColor="#fff" stopOpacity="0.55" />
            <stop offset="0.45" stopColor="#fff" stopOpacity="0" />
            <stop offset="1" stopColor="#000" stopOpacity="0.28" />
          </radialGradient>
          <filter id="ny-glow" x="-100%" y="-100%" width="300%" height="300%">
            <feGaussianBlur stdDeviation="3.2" />
          </filter>
        </defs>

        {SWAGS.map((swag) => (
          <g key={swag} className="ny-garland__wire">
            <path className="ny-garland__strand" d={swagPath(swag)} />
            <path className="ny-garland__strand ny-garland__strand--twist" d={swagPath(swag)} />
          </g>
        ))}

        {BULBS.map((bulb) => (
          <g key={bulb.key} transform={`translate(${bulb.x.toFixed(2)} ${bulb.y.toFixed(2)})`}>
            <g
              className="ny-bulb"
              style={
                {
                  '--tilt': `${bulb.tilt}deg`,
                  '--bulb': bulb.color,
                  '--sway-delay': bulb.swayDelay,
                  '--sway-duration': bulb.swayDuration,
                  '--twinkle-delay': bulb.twinkleDelay,
                  '--twinkle-duration': bulb.twinkleDuration,
                } as CSSProperties
              }
            >
              <circle className="ny-bulb__glow" cx="0" cy="10" r="8" filter="url(#ny-glow)" />
              <path className="ny-bulb__socket-wire" d="M0 -0.6 V1.2" />
              <rect className="ny-bulb__cap" x="-2" y="0.6" width="4" height="4" rx="0.9" />
              <path className="ny-bulb__cap-ring" d="M-2 2.2 H2 M-2 3.4 H2" />
              <path
                className="ny-bulb__glass"
                d="M-3.3 5.2 C-3.8 9.4 -2.9 13.8 0 14.7 C2.9 13.8 3.8 9.4 3.3 5.2 C2.5 3.9 -2.5 3.9 -3.3 5.2 Z"
              />
              <path
                className="ny-bulb__shade"
                d="M-3.3 5.2 C-3.8 9.4 -2.9 13.8 0 14.7 C2.9 13.8 3.8 9.4 3.3 5.2 C2.5 3.9 -2.5 3.9 -3.3 5.2 Z"
              />
              <ellipse className="ny-bulb__core" cx="0" cy="9.8" rx="1.3" ry="2.1" />
              <ellipse className="ny-bulb__shine" cx="-1.35" cy="7.6" rx="0.7" ry="1.9" />
            </g>
          </g>
        ))}

        {[0, 100, 200, 300, 400].map((x) => (
          <Sprig key={x} x={x} />
        ))}
      </svg>
    </>
  )
}
