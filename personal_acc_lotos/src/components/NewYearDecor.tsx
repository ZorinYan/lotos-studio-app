import type { CSSProperties } from 'react'
import './NewYearDecor.css'

export function NavSnowCap() {
  return (
    <svg className="ny-nav-snow" viewBox="0 0 400 16" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="ny-nav-snow-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#efe6ea" />
        </linearGradient>
      </defs>
      <path
        d="M0 9 C6 4 14 3 22 5 C30 1 42 1 50 4 C60 0 74 1 82 5 C92 2 104 2 112 5 C124 1 138 1 146 4 C156 1 170 2 178 5 C188 1 202 0 212 4 C222 1 236 2 244 5 C254 1 268 1 278 4 C288 0 302 1 310 5 C320 2 334 1 342 4 C352 1 366 2 374 5 C384 2 394 4 400 9 L400 10 C396 10 393 11 391 13 C389 15 386 14 386 11 C380 10 372 11 360 11 C352 11 349 12 348 14 C347 16 344 15 344 12 C330 11 300 12 270 11 C262 11 260 13 259 15 C258 16 255 15 255 12 C230 11 200 12 170 11 C160 11 158 12 157 14 C156 16 153 15 153 12 C120 11 90 12 62 11 C54 11 52 13 51 14 C50 16 47 15 47 12 C30 11 14 11 0 10 Z"
        fill="url(#ny-nav-snow-fill)"
      />
      <path
        className="ny-nav-snow__sparkle"
        d="M30 5.5 h0.01 M96 4.5 h0.01 M164 5 h0.01 M228 4.2 h0.01 M296 4.8 h0.01 M362 5 h0.01"
      />
    </svg>
  )
}

export function NavStar() {
  return (
    <svg className="ny-nav-star" viewBox="-6 -6 12 12" aria-hidden="true">
      <path d="M0 -5.4 C0.6 -1.6 1.6 -0.6 5.4 0 C1.6 0.6 0.6 1.6 0 5.4 C-0.6 1.6 -1.6 0.6 -5.4 0 C-1.6 -0.6 -0.6 -1.6 0 -5.4 Z" />
    </svg>
  )
}

const BAUBLES = [
  { right: 80, length: 26, size: 30, tone: 'rose', delay: '0s', duration: '4.2s' },
  { right: 42, length: 50, size: 38, tone: 'gold', delay: '-1.3s', duration: '5s' },
  { right: 10, length: 16, size: 26, tone: 'plum', delay: '-2.4s', duration: '3.6s' },
] as const

const SPARKLES = [
  { left: '18%', top: '22%', size: 7, delay: '0s' },
  { left: '42%', top: '12%', size: 5, delay: '1.1s' },
  { left: '56%', top: '70%', size: 6, delay: '2.2s' },
  { left: '30%', top: '82%', size: 4, delay: '0.6s' },
  { left: '8%', top: '58%', size: 5, delay: '1.7s' },
]

function Bauble({ tone, size }: { tone: string; size: number }) {
  const id = `ny-bauble-${tone}`
  return (
    <svg className="ny-bauble__ball" width={size} height={size + 6} viewBox="-12 -15 24 27" aria-hidden="true">
      <defs>
        <radialGradient id={id} cx="0.34" cy="0.3" r="0.85">
          <stop offset="0" className={`ny-bauble__stop-a ny-bauble__stop-a--${tone}`} />
          <stop offset="0.55" className={`ny-bauble__stop-b ny-bauble__stop-b--${tone}`} />
          <stop offset="1" className={`ny-bauble__stop-c ny-bauble__stop-c--${tone}`} />
        </radialGradient>
        <linearGradient id="ny-bauble-cap" x1="0" x2="1">
          <stop offset="0" stopColor="#8a6a3c" />
          <stop offset="0.5" stopColor="#f2d79b" />
          <stop offset="1" stopColor="#7a5a30" />
        </linearGradient>
      </defs>
      <path className="ny-bauble__loop" d="M-1.6 -14 a1.6 1.6 0 1 1 3.2 0" />
      <rect x="-3.2" y="-13.4" width="6.4" height="3.6" rx="0.8" fill="url(#ny-bauble-cap)" />
      <circle cy="0.4" r="10.6" fill={`url(#${id})`} />
      <path className={`ny-bauble__band ny-bauble__band--${tone}`} d="M-10.3 2.6 C-4 5.4 4 5.4 10.3 2.6" />
      <ellipse cx="-3.8" cy="-3.6" rx="2.4" ry="3.6" className="ny-bauble__shine" transform="rotate(28 -3.8 -3.6)" />
      <circle cx="3.6" cy="5.2" r="0.9" className="ny-bauble__glint" />
    </svg>
  )
}

function festiveLine(now = new Date()): string {
  const month = now.getMonth()
  const year = now.getFullYear()
  if (month === 0) {
    return `С Новым ${year} годом!`
  }
  return `С наступающим ${year + 1} годом!`
}

export function CabinetFestive() {
  return (
    <>
      <svg className="ny-cabinet-frost" viewBox="0 0 400 18" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 0 H400 V6 C392 8 386 12 380 9 C372 6 366 13 356 10 C348 7 340 11 332 9 C322 6 316 14 306 10 C296 6 288 10 280 8 C270 6 262 15 252 10 C242 6 236 9 226 8 C216 7 210 13 200 9 C190 6 182 11 172 9 C162 7 156 14 146 10 C136 7 128 10 118 8 C108 6 102 12 92 9 C82 6 74 11 64 9 C54 7 48 13 38 10 C28 7 20 9 10 7 C6 6 2 7 0 8 Z" />
      </svg>
      <div className="ny-cabinet-sparkles" aria-hidden="true">
        {SPARKLES.map((sparkle) => (
          <span
            key={`${sparkle.left}-${sparkle.top}`}
            className="ny-cabinet-sparkle"
            style={
              {
                left: sparkle.left,
                top: sparkle.top,
                '--size': `${sparkle.size}px`,
                animationDelay: sparkle.delay,
              } as CSSProperties
            }
          />
        ))}
      </div>
      <div className="ny-baubles" aria-hidden="true">
        {BAUBLES.map((bauble) => (
          <span
            key={bauble.tone}
            className="ny-bauble"
            style={
              {
                right: bauble.right,
                '--len': `${bauble.length}px`,
                animationDelay: bauble.delay,
                animationDuration: bauble.duration,
              } as CSSProperties
            }
          >
            <span className="ny-bauble__thread" />
            <Bauble tone={bauble.tone} size={bauble.size} />
          </span>
        ))}
      </div>
    </>
  )
}

export function CabinetFestiveLine() {
  return (
    <p className="ny-cabinet-greeting">
      <NavStar />
      <span>{festiveLine()}</span>
    </p>
  )
}
