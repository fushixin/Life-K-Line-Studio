import { smooth, type View } from '../engine/camera'
import { metric } from '../stories'
import { age, clamp, type TimelineMapping } from '../engine'
import type { LifeEvent, Project } from '../model'
function themeCount(theme: string) {
  return theme === '高燃人生逆袭' ? 0.79 : theme === '电影级人生回忆' ? 1.14 : 1
}
export const ease = smooth
type Props = {
  p: Project
  m: TimelineMapping
  t: number
  w: number
  h: number
  view: View
  at: ReturnType<TimelineMapping['at']>
  event?: LifeEvent
  out: number
}
export function KlineChart({ p, m, t, w, h, view, at, event, out }: Props) {
  const s = p.settings,
    has = (x: string) => s.indicators.includes(x),
    wide = w > h
  const { index, c, price, progress, change, date } = at,
    stat = m.stats[index],
    ink = change >= 0 ? s.up : s.down,
    tag = price >= c.open ? s.up : s.down
  const top = h * (wide ? 0.27 : 0.305),
    bot = h * (wide ? 0.722 : 0.68),
    L = w * 0.043,
    R = w - (wide ? 162 : 136),
    right = R - 24
  const history = Math.max(view.history, ease(out * 1.9))
  const count = ((wide ? 83 : 53) / view.zoom) * themeCount(s.theme)
  const cursor = index + progress,
    span = Math.max(
      5,
      Math.min(cursor + 8 / view.zoom, count) + (cursor - Math.min(cursor + 8 / view.zoom, count)) * history,
    )
  const start = Math.max(0, cursor - span),
    dx = (right - L) / Math.max(span, 12 / view.zoom),
    stride = Math.max(1, Math.ceil(span / 280))
  const data: {
    x: number
    open: number
    close: number
    high: number
    low: number
    volume: number
    date: string
    i: number
    color: string
  }[] = []
  for (let j = Math.floor(start); j <= index; j += stride) {
    const last = Math.min(index, j + stride - 1),
      a = m.candles[j],
      b = m.candles[last],
      isNow = last === index
    const group = m.candles.slice(j, last + 1)
    const close = isNow ? price : b.close,
      high = Math.max(
        ...group.map((q) =>
          q === c ? Math.max(price, c.open) + (c.high - Math.max(c.open, c.close)) * progress : q.high,
        ),
      ),
      low = Math.min(
        ...group.map((q) =>
          q === c ? Math.min(price, c.open) - (Math.min(c.open, c.close) - c.low) * progress : q.low,
        ),
      )
    data.push({
      x: L + (j - start + stride * 0.5) * dx,
      open: a.open,
      close,
      high,
      low,
      volume: isNow ? c.volume * progress : b.volume,
      date: a.date,
      i: last,
      color: close >= a.open ? s.up : s.down,
    })
  }
  const max = Math.max(...data.map((a) => a.high)),
    min = Math.min(...data.map((a) => a.low)),
    volume = Math.max(1, ...data.map((a) => a.volume))
  const spread = Math.max(max - min, max * 0.06, 0.01),
    y = (v: number) => bot - ((v - min) / spread) * (bot - top),
    latest = data.at(-1)!,
    cy = y(price),
    bar = clamp(dx * stride * 0.69, 1, 32)
  const moves = [5, 10, 20, 60],
    colors = ['#ffcd62', '#5cafff', '#bf92ff', '#36ddd2']
  const marker = event && event.display === '悬浮回忆' && !event.images.length ? event : undefined
  const markerCandle = marker ? (data.find((a) => a.date >= marker.date) ?? latest) : latest
  const mx = clamp(markerCandle.x, 150, R - 135),
    my = clamp(y(markerCandle.high) - 110, top - 60, bot - 105)
  const text = wide ? 24 : 20
  const tickStep = Math.max(
    1,
    Math.ceil(data.length / (wide ? 6 : 4)),
    Math.ceil((wide ? 131 : 106) / (dx * stride)),
  )
  const ticks = data.filter((a) => (a.i + 1) % (tickStep * stride) < stride && a.x > L + 30)
  const showDay = ticks.some((a, i) => i > 0 && a.date.slice(0, 7) === ticks[i - 1].date.slice(0, 7))
  const roll = clamp(view.roll, -Math.min(5, (3.8 * h) / w), Math.min(5, (3.8 * h) / w))
  const cx = clamp(view.dx * w * 0.021, -26, (wide ? 28 : 18) - Math.abs(roll) * h * 0.0055)
  const dy = clamp(view.dy * h * 0.034, -h * 0.034, 0.035 * h - Math.abs(roll) * w * 0.0088)
  return (
    <svg
      width={w}
      height={h}
      style={{ position: 'absolute', inset: 0, overflow: 'hidden', fontVariantNumeric: 'tabular-nums' }}
    >
      <defs>
        <radialGradient id="pulse">
          <stop stopColor={tag} stopOpacity=".9" />
          <stop offset="1" stopColor={tag} stopOpacity="0" />
        </radialGradient>
      </defs>
      <g transform={'translate(' + cx + ' ' + dy + ') rotate(' + roll + ' ' + w / 2 + ' ' + h / 2 + ')'}>
        {Array.from({ length: 7 }, (_, i) => {
          const yy = top - 24 + ((bot - top + 48) * i) / 6
          return (
            <g key={i}>
              <path
                d={'M' + L + ' ' + yy + 'H' + R}
                stroke="#e1ecff"
                strokeOpacity=".14"
                strokeWidth="1.3"
                strokeDasharray="6 7"
              />
              {Math.abs(yy - cy) > 32 && (
                <text x={R + 14} y={yy + 7} fontSize={text} fill="#b2bac9">
                  {(min + ((bot - yy) / (bot - top)) * spread).toFixed(2)}
                </text>
              )}
            </g>
          )
        })}
        {data.map((a, i) => {
          return (
            <g key={i}>
              {ticks.includes(a) && (
                <>
                  <path
                    d={'M' + a.x + ' ' + (top - 45) + 'V' + h * 0.83}
                    stroke="#d1ddf5"
                    strokeOpacity=".15"
                    strokeDasharray="5 7"
                  />
                  <text x={a.x} y={h * 0.861} textAnchor="middle" fontSize={text} fill="#aab1c1">
                    {(showDay ? a.date.slice(5) : a.date.slice(0, 7)).replace('-', '.')}
                  </text>
                </>
              )}
              <path
                d={'M' + a.x + ' ' + y(a.low) + 'V' + y(a.high)}
                stroke={a.color}
                strokeWidth={Math.max(1.5, bar * 0.17)}
              />
              <rect
                fill={a.color}
                x={a.x - bar / 2}
                y={y(Math.max(a.open, a.close))}
                width={bar}
                height={Math.max(2, Math.abs(y(a.open) - y(a.close)))}
              />
              {has('模拟成交量') && (
                <rect
                  x={a.x - bar / 2}
                  y={h * (0.818 - (0.075 * a.volume) / volume)}
                  height={(h * 0.075 * a.volume) / volume}
                  width={bar}
                  fill={a.color}
                  opacity=".55"
                />
              )}
            </g>
          )
        })}
        {moves.map(
          (len, j) =>
            has('MA' + len) && (
              <polyline
                key={len}
                fill="none"
                stroke={colors[j]}
                strokeWidth="2.3"
                opacity=".93"
                points={data
                  .map((a) => {
                    const rows = m.candles.slice(Math.max(0, a.i - len + 1), a.i + 1)
                    return (
                      a.x + ',' + y(rows.reduce((n, b) => n + (b === c ? price : b.close), 0) / rows.length)
                    )
                  })
                  .join(' ')}
              />
            ),
        )}
        {has('趋势线') && (
          <line
            x1={L}
            y1={y(data[0].open)}
            x2={latest.x}
            y2={cy}
            stroke="white"
            strokeDasharray="10 6"
            strokeWidth={2}
          />
        )}
        {['压力线', '支撑线'].map(
          (k, i) =>
            has(k) && (
              <path
                key={i}
                d={'M' + L + ' ' + y(i ? min : max) + 'H' + R}
                stroke={i ? s.down : s.up}
                strokeDasharray="8 5"
                strokeWidth={2}
              />
            ),
        )}
        {has('阶段高低点') &&
          data
            .filter((a) => a.high === max || a.low === min)
            .slice(-2)
            .map((a) => (
              <text key={a.i} x={a.x} y={y(a.high === max ? max : min) - 18} fill="white" fontSize={text}>
                {(a.high === max ? max : min).toFixed(2)}
              </text>
            ))}
        <path
          d={'M' + L + ' ' + cy + 'H' + R}
          stroke={tag}
          strokeWidth="2"
          strokeDasharray="8 7"
          opacity=".85"
        />
        <rect x={R} y={cy - 22} width={wide ? 130 : 116} height={44} rx="5" fill={tag} />
        <text
          x={R + (wide ? 65 : 58)}
          y={cy + 9}
          fill="white"
          textAnchor="middle"
          fontWeight="bold"
          fontSize={text + 3}
        >
          {price.toFixed(2)}
        </text>
        <circle cx={latest.x} cy={cy} r={s.reduced ? 32 : 48 + Math.sin(t * 5) * 12} fill="url(#pulse)" />
        <circle cx={latest.x} cy={cy} r="6" fill="#fff" />
        {view.punch > 0 && (
          <g opacity={view.punch} transform={'translate(' + latest.x + ' ' + cy + ')'}>
            <circle r={32 + 90 * (1 - view.punch)} stroke={tag} strokeWidth={4} fill="none" />
            <circle r={158} fill="url(#pulse)" opacity=".58" />
          </g>
        )}
        {marker && (
          <g>
            <path
              d={'M' + mx + ' ' + (my + 32) + 'L' + markerCandle.x + ' ' + y(markerCandle.high)}
              stroke="#ffd18f"
              strokeDasharray="5 4"
              strokeWidth="2"
            />
            <circle cx={markerCandle.x} cy={y(markerCandle.high)} r="8" fill="#ffd489" />
            <rect
              x={mx - 108}
              y={my - 27}
              width={216}
              height={59}
              rx="9"
              fill="#15141b"
              fillOpacity=".88"
              stroke="#eeb968"
            />
            <path
              transform={'translate(' + (mx - 84) + ' ' + (my - 14) + ')'}
              d="M0 30V0L27 6L0 16"
              fill="#ffcf85"
              stroke="#ffcf85"
              strokeWidth="3"
            />
            <text x={mx + 17} y={my + 12} fontSize="29" fontWeight={600} fill="#ffe2ad" textAnchor="middle">
              {marker.title.slice(0, 6)}
            </text>
          </g>
        )}
      </g>
      <g transform={'translate(' + L + ' ' + h * 0.079 + ')'}>
        <rect width={7} height={34} y={-29} rx={2} fill={ink} />
        <text x="23" fontSize="33" fontWeight={600} fill="#f4f6fc">
          {s.story !== '人生' || s.metric.trim()
            ? metric(p)
            : s.theme === '地球 Online' && p.life.birth
              ? 'LV.' + age(p.life.birth, date) + '  ' + s.title
              : s.title}
        </text>
        {wide && s.theme !== '地球 Online' && (
          <text
            x={(s.story !== '人生' || s.metric.trim() ? metric(p) : s.title).length * 34 + 50}
            fill="#c3c6d2"
            letterSpacing={4}
            fontSize="21"
          >
            {s.subtitle}
          </text>
        )}
        <text y="82" fontSize={wide ? 76 : 65} fill={ink} fontWeight="bold" fontFamily="Arial">
          {price.toFixed(2)}
        </text>
        {has('累计涨跌') && (
          <text
            x={wide ? 259 : 220}
            y="78"
            fill={ink}
            fontFamily="Arial"
            fontWeight="bold"
            fontSize={wide ? 38 : 31}
          >
            {change > 0 ? '+' : ''}
            {change.toFixed(2)}%
          </text>
        )}
        <text y="128" fill="#dde2ef" fontSize={text}>
          {has('历史最高') ? '历史最高 ' + stat.peak.toFixed(2) + '   ' : ''}
          {has('最大回撤') ? '最大回撤 ' + (stat.dd * 100).toFixed(2) + '%' : ''}
        </text>
      </g>
      <g transform={'translate(' + (w - L) + ' ' + h * 0.08 + ')'} textAnchor="end" fill="#f7f5f3">
        <text fontSize="38" fontFamily="Arial" letterSpacing="3" fontWeight="600">
          {date.replaceAll('-', '.')}
        </text>
        <text y="53" fontSize="28" letterSpacing="2">
          {p.life.birth ? age(p.life.birth, date) + ' 岁    /    ' : ''}
          {at.s.name}
        </text>
      </g>
      {has('模拟成交量') && (
        <text x={L} y={h * 0.765} fontSize={19} fill="#acb3c2">
          VOL · 模拟
        </text>
      )}
    </svg>
  )
}
