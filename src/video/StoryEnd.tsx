import { AbsoluteFill } from 'remotion'
import type { Project } from '../model'
import type { TimelineMapping } from '../engine'
import { stories, storyStats, metric } from '../stories'
import { ease } from './Chart'

export function StoryEnd({
  p,
  m,
  w,
  h,
  phase,
}: {
  p: Project
  m: TimelineMapping
  w: number
  h: number
  phase: number
}) {
  const profile = stories[p.settings.story],
    accent = profile.accent,
    stats = storyStats(p, m)
  const wide = w > h
  const scale = Math.min(1, h / (wide ? 840 : 960))
  const chartWidth = wide ? 1080 : 750
  const n = Math.min(260, m.candles.length)
  const data = [
    p.life.initial,
    ...Array.from({ length: n }, (_, i) => m.candles[Math.ceil(((i + 1) * m.candles.length) / n) - 1].close),
  ]
  const min = Math.min(...data),
    span = Math.max(0.001, Math.max(...data) - min)
  const points = data
    .map((v, i) => [(chartWidth * i) / n, 126 - (112 * (v - min)) / span].join(','))
    .join(' ')
  const visible = ease(phase * 3.1)
  const list = [
    ['峰值', stats.peak.toFixed(2)],
    ['最终值', stats.last.toFixed(2)],
    ['最大回撤', (stats.dd * 100).toFixed(2) + '%'],
  ]
  return (
    <AbsoluteFill
      style={{
        alignItems: 'center',
        justifyContent: 'center',
        textAlign: 'center',
        opacity: ease(phase * 6),
        background: 'radial-gradient(ellipse at 50% 40%,' + profile.background + 'f5 15%,#06070bfF 90%)',
      }}
    >
      <div
        style={{
          width: chartWidth,
          transform: 'translateY(' + (1 - visible) * 26 + 'px) scale(' + scale + ')',
          flexShrink: 0,
        }}
      >
        <div style={{ color: accent, fontSize: 25, letterSpacing: 6 }}>
          {profile.tag}　/　{metric(p)}
        </div>
        <div style={{ fontWeight: 700, fontSize: wide ? 71 : 60, letterSpacing: 4, margin: '12px 0 16px' }}>
          {profile.end}
        </div>
        <div style={{ color: '#ddd6df', fontSize: 27, letterSpacing: 1 }}>
          {p.life.start.replaceAll('-', '.')}　—　{p.life.end.replaceAll('-', '.')}　 ·　{profile.dates[2]}{' '}
          {stats.days} 天
        </div>
        <svg width={chartWidth} height={140} style={{ margin: '38px auto 18px', overflow: 'visible' }}>
          <defs>
            <linearGradient id="historyShade" x1="0" y1="0" x2="0" y2="1">
              <stop stopColor={accent} stopOpacity=".29" />
              <stop offset="1" stopColor={accent} stopOpacity="0" />
            </linearGradient>
          </defs>
          {[14, 70, 126].map((y) => (
            <path key={y} stroke="#ffffff21" strokeDasharray="3 7" d={'M0 ' + y + 'h' + chartWidth} />
          ))}
          <g style={{ clipPath: 'inset(-8px ' + ((1 - visible) * 100 - 1) + '% -8px -8px)' }}>
            <polygon points={'0,140 ' + points + ' ' + chartWidth + ',140'} fill="url(#historyShade)" />
            <polyline fill="none" strokeWidth={4} stroke={accent} points={points} strokeLinejoin="round" />
            <circle fill={accent} r={7} cx={chartWidth} cy={126 - (112 * (stats.last - min)) / span} />
          </g>
        </svg>
        <div style={{ display: 'flex', margin: '10px 0 36px' }}>
          {list.map(([key, value], i) => (
            <div
              key={key}
              style={{
                width: '33.33%',
                borderLeft: i ? '1px solid #ffffff29' : 'none',
                opacity: ease(phase * 6 - i * 0.42),
              }}
            >
              <div style={{ color: '#d4cdd6', fontSize: 24, letterSpacing: 4 }}>{key}</div>
              <div
                style={{
                  fontSize: Math.min(wide ? 54 : 48, (chartWidth * 0.5) / value.length),
                  color: i === 0 ? accent : 'white',
                  fontFamily: 'Arial',
                  fontWeight: 600,
                  marginTop: 9,
                }}
              >
                {value}
              </div>
            </div>
          ))}
        </div>
        <div
          style={{
            fontSize: wide ? 36 : 33,
            letterSpacing: 2,
            lineHeight: 1.6,
            opacity: ease(phase * 4 - 0.8),
            overflowWrap: 'anywhere',
          }}
        >
          {p.outro.text}
        </div>
        {p.settings.author && (
          <div style={{ color: accent, marginTop: 16, fontSize: 25 }}>—　{p.settings.author}</div>
        )}
      </div>
    </AbsoluteFill>
  )
}
