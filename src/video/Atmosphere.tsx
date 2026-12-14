import { useId } from 'react'
import { clamp, random } from '../engine'
import { smooth } from '../engine/camera'

export const cinematic = (mode: string) =>
  [
    '体积光束',
    '胶片漏光',
    '流星雨',
    '林间流萤',
    '暖光散景',
    '镜头光晕',
    '飘落花瓣',
    '斜雨',
    '冲击碎光',
  ].includes(mode)
type Props = {
  mode: string
  w: number
  h: number
  u: number
  length: number
  color: string
  seed: number
  n: number
  alpha: number
  reduced: boolean
  speed?: number
  x?: number
  y?: number
}
const tau = 2 * Math.PI
const fract = (n: number) => n - Math.floor(n)
export function Atmosphere({
  mode,
  w,
  h,
  u,
  length,
  color,
  seed,
  n,
  alpha,
  reduced,
  speed = 1,
  x = 66,
  y = 38,
}: Props) {
  const uid = useId().replaceAll(':', ''),
    r = random(seed),
    t = reduced ? 0 : u * speed
  const p = reduced ? 0.5 : clamp(t / length)
  const cx = (w * x) / 100,
    cy = (h * y) / 100
  const flare = mode === '镜头光晕',
    shock = mode === '冲击碎光',
    warm = mode === '暖光散景',
    rain = mode === '斜雨'
  const X = cx + (p - 0.5) * w * 0.25,
    Y = cy + Math.sin(p * Math.PI) * h * 0.035
  const burst = clamp((p - 0.36) * 2.5),
    energy = smooth((p - 0.32) * 7) * (1 - smooth((p - 0.5) * 2))
  if (reduced && shock) return null
  const url = (s: string) => 'url(#' + uid + s + ')'
  return (
    <svg
      width={w}
      height={h}
      aria-hidden="true"
      style={{
        position: 'absolute',
        inset: 0,
        opacity: alpha,
        maskImage: 'linear-gradient(transparent,black 16%,black 72%,transparent 96%)',
        pointerEvents: 'none',
      }}
    >
      <defs>
        <linearGradient id={uid + 'beam'}>
          <stop stopColor={color} stopOpacity="0" />
          <stop offset=".48" stopColor={color} stopOpacity=".8" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
        <linearGradient id={uid + 'tail'} x2="1" y2="0">
          <stop stopColor="#fff" />
          <stop offset=".22" stopColor={color} stopOpacity=".74" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
        <radialGradient id={uid + 'glow'}>
          <stop stopColor="#fffbe5" />
          <stop offset=".08" stopColor={color} stopOpacity=".95" />
          <stop offset=".32" stopColor={color} stopOpacity=".45" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={uid + 'lens'}>
          <stop stopColor={color} stopOpacity=".24" />
          <stop offset=".66" stopColor={color} stopOpacity=".42" />
          <stop offset=".79" stopColor="#fff6dc" stopOpacity=".49" />
          <stop offset=".99" stopColor={color} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={uid + 'petal'} x2="1" y2="1">
          <stop stopColor="#fff3de" />
          <stop offset=".5" stopColor={color} />
          <stop offset="1" stopColor="#cb5069" />
        </linearGradient>
        <linearGradient id={uid + 'rain'} x2="0" y2="1">
          <stop stopColor={color} stopOpacity="0" />
          <stop offset=".97" stopColor={color} />
          <stop offset="1" stopColor="#fff" />
        </linearGradient>
      </defs>
      {mode === '体积光束' ? (
        <g transform={`translate(${cx} ${cy})`}>
          <circle r={w * 0.32} fill={url('glow')} opacity=".65" />
          {Array.from({ length: Math.min(28, n) }, (_, i) => {
            const angle = (x - 50) * 0.85 + (r() - 0.5) * 72 + 4 * Math.sin(t * 0.42 + i)
            const radius = h * (0.06 + 0.29 * r() ** 2)
            return (
              <path
                key={i}
                d={`M-3 0 L${-radius} ${h * 1.7} H${radius} L3 0Z`}
                fill={url('beam')}
                transform={`rotate(${angle})`}
                opacity={(0.06 + r() * 0.16) * (0.8 + 0.2 * Math.sin(i + t))}
              />
            )
          })}
        </g>
      ) : mode === '胶片漏光' ? (
        <g opacity={0.64 + 0.16 * Math.sin(t * 2.7)}>
          <ellipse cx={cx + Math.sin(t) * w * 0.09} cy={cy} rx={w * 0.46} ry={h * 1.25} fill={url('glow')} />
          <ellipse
            cx={cx + Math.cos(t * 0.68) * w * 0.13}
            cy={cy + h * 0.24}
            rx={w * 0.11}
            ry={h * 1.4}
            fill={url('glow')}
            opacity=".66"
          />
        </g>
      ) : mode === '流星雨' ? (
        Array.from({ length: n }, (_, i) => {
          const v = fract(r() + t * (0.24 + r() * 0.31)),
            size = 0.35 + r() * 0.75
          const x = (r() * 1.4 + 0.06 - v * 0.66) * w,
            y = (r() * 0.68 - 0.26 + v * 0.54) * h
          const len = w * 0.19 * size
          return (
            <g
              key={i}
              transform={`translate(${x} ${y}) rotate(-27)`}
              opacity={Math.sin(v * Math.PI) ** 3 * 0.86}
            >
              <path fill={url('tail')} d={`M0 ${-1.8 * size} L${len} 0 L0 ${1.8 * size}Z`} />
              <circle r={size * 15} fill={url('glow')} />
            </g>
          )
        })
      ) : flare ? (
        <g opacity={0.6 + 0.4 * Math.sin(Math.PI * p)}>
          <ellipse cx={X} cy={Y} rx={w * 0.44} ry={h * 0.48} fill={url('glow')} opacity=".66" />
          <ellipse cx={X} cy={Y} rx={w * 0.58} ry={21} fill={url('glow')} />
          <ellipse cx={X} cy={Y} rx={w * 0.46} ry={4} fill={url('glow')} />
          <circle cx={X} cy={Y} r="55" fill={url('glow')} />
          {Array.from({ length: 8 }, (_, i) => {
            const q = 0.38 + i * 0.29
            return (
              <circle
                key={i}
                cx={X + q * (w / 2 - X)}
                cy={Y + q * (h / 2 - Y)}
                r={r() ** 2 * 66 + 12}
                opacity={0.1 + r() * 0.37}
                fill={url('lens')}
              />
            )
          })}
        </g>
      ) : shock ? (
        <g opacity={energy}>
          <ellipse
            cx={cx}
            cy={cy}
            rx={210 + burst * w * 0.64}
            ry={120 + burst * h * 0.66}
            fill={url('glow')}
            opacity={0.6 * (1 - burst)}
          />
          {[0, 1].map((i) => (
            <ellipse
              key={i}
              cx={cx}
              cy={cy}
              rx={30 + burst * w * (0.49 + i * 0.04)}
              ry={24 + burst * h * (0.4 + i * 0.05)}
              stroke={color}
              strokeWidth={3 - i}
              opacity={(1 - burst) * 0.8}
              fill="none"
            />
          ))}
          {Array.from({ length: n }, (_, i) => {
            const a = r() * tau,
              dist = r() ** 0.6 * w * 0.56 * (1 - (1 - burst) ** 2),
              l = r() * 50 + 5,
              b = r() ** 2 * 8 + 1
            return (
              <path
                key={i}
                transform={
                  'translate(' +
                  (cx + dist * Math.cos(a)) +
                  ' ' +
                  (cy + dist * 0.64 * Math.sin(a) + 260 * burst ** 2) +
                  ') rotate(' +
                  ((a * 180) / Math.PI + burst * 90 * (r() - 0.5)) +
                  ')'
                }
                d={'M0 0L' + l + ' ' + b + 'L' + l * 0.79 + ' ' + -b * 0.7 + 'Z'}
                fill={i % 4 ? color : '#fff'}
                opacity={0.35 + 0.65 * r()}
              />
            )
          })}
        </g>
      ) : (
        Array.from({ length: n }, (_, i) => {
          const depth = 0.18 + 0.82 * r() ** 1.8
          const f = r() * tau,
            initialX = r(),
            initialY = r(),
            drift = t * (1 + depth)
          if (mode === '林间流萤') {
            const x = initialX * w + Math.sin(f + drift * 0.72) * w * 0.043
            const y = fract(initialY - drift * 0.044) * (h + 80) - 40 + Math.cos(f + drift) * 23
            return (
              <circle
                key={i}
                cx={x}
                cy={y}
                r={5 + depth ** 2 * 25}
                fill={url('glow')}
                opacity={0.16 + 0.82 * (0.5 + 0.5 * Math.sin(drift * 2 + f)) ** 2}
              />
            )
          }
          if (rain) {
            const v = fract(initialY + t * (0.52 + depth * 0.8)),
              x = fract(initialX - v * 0.135) * (w + 120) - 46,
              y = v * (h + 180) - 140
            const len = 20 + depth ** 2 * 110
            return (
              <path
                key={i}
                stroke={url('rain')}
                strokeWidth={0.6 + depth * 2.1}
                strokeLinecap="round"
                opacity={0.18 + 0.55 * depth}
                d={'M' + x + ' ' + y + 'l' + ((-0.135 * w) / h) * len + ' ' + len}
              />
            )
          }
          if (warm) {
            const x = initialX * w + Math.sin(drift * 0.39 + f) * 92,
              y = fract(initialY - drift * 0.036) * (h + 200) - 100
            const edge = clamp(Math.abs(y / h - 0.45) * 2 + 0.23)
            return (
              <circle
                key={i}
                cx={x}
                cy={y}
                r={6 + depth ** 3 * 107}
                opacity={edge * (0.42 + 0.4 * Math.sin(f + drift * 0.91))}
                fill={i % 3 ? url('lens') : url('glow')}
              />
            )
          }
          const v = fract(initialY + drift * 0.094)
          const x = fract(initialX + v * 0.29 + 0.06 * Math.sin(drift * 1.44 + f)) * (w + 96) - 48
          const y = v * (h + 120) - 60 + 16 * Math.sin(drift * 2 + f)
          const twist = Math.sin(f + drift * 1.73),
            size = 0.18 + depth ** 2 * 1.3
          return (
            <g
              key={i}
              opacity={0.37 + depth * 0.56}
              transform={
                'translate(' +
                x +
                ' ' +
                y +
                ') rotate(' +
                (f * 56 + 54 * Math.sin(drift + f)) +
                ') scale(' +
                size +
                ' ' +
                size * (0.13 + 0.87 * Math.abs(twist)) +
                ')'
              }
            >
              <path d="M-16 6Q-9-16 10-10L12-6L17-7Q20 9-16 6" fill={url('petal')} />
              <path d="M-16 6Q-4 4 12-6" stroke="white" opacity=".57" fill="none" />
            </g>
          )
        })
      )}
    </svg>
  )
}
