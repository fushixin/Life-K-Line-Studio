import { segment, type Project, type TrendSegment, type CandleData } from '../model'
export const day = (s: string) => Date.parse(s + 'T00:00:00Z') / 86400000
export const iso = (n: number) => new Date(Math.floor(n) * 86400000).toISOString().slice(0, 10)
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x))
export function age(birth: string | undefined, date: string) {
  return !birth || date < birth
    ? '—'
    : String(+date.slice(0, 4) - +birth.slice(0, 4) - Number(date.slice(5) < birth.slice(5)))
}
export function random(seed: number) {
  let x = seed | 0
  return () => {
    x = (Math.imul(1664525, x) + 1013904223) | 0
    return (x >>> 0) / 4294967296
  }
}
export const finish = (s: TrendSegment, open: number) =>
  s.mode === '结束指数' ? s.target : open * (1 + s.change / 100)
export function ranges(p: Project) {
  const list: TrendSegment[] = [],
    gaps: string[] = []
  let cursor = day(p.life.start)
  const end = day(p.life.end)
  if (cursor > end) throw Error('人生起始日期晚于结束日期')
  function fill(to: number) {
    if (to <= cursor) return
    const start = iso(cursor),
      end = iso(to - 1),
      id = 'gap_' + cursor
    gaps.push(start + ' 至 ' + end)
    list.push(
      segment.parse({
        id,
        start,
        end,
        name: '未配置 · 横盘',
        trend: '窄幅横盘',
        change: 0,
        volatility: 0,
        duration: Math.min(6, 1 + (to - cursor) / 365),
      }),
    )
  }
  for (const s of [...p.segments].sort((a, b) => a.start.localeCompare(b.start))) {
    if (s.start > s.end || s.end > p.life.end || s.start < p.life.start)
      throw Error(s.name + ' 日期超出人生范围或起止倒置')
    if (day(s.start) < cursor) throw Error(s.name + ' 与上一阶段日期重叠')
    fill(day(s.start))
    list.push(s)
    cursor = day(s.end) + 1
  }
  fill(end + 1)
  return { list, gaps }
}
function dates(p: Project, s: TrendSegment) {
  const a = day(s.start),
    b = day(s.end),
    period = p.life.period
  const months = ({ 月线: 1, 季线: 3, 年线: 12 } as Record<string, number>)[period]
  const edges = [a]
  while (edges.at(-1)! <= b) {
    const d = edges.at(-1)!,
      dt = new Date(d * 86400000)
    const next = months
      ? Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth() + months, 1) / 86400000
      : d + (period === '日线' ? 1 : period === '周线' ? 7 : p.life.days)
    edges.push(Math.min(b + 1, next))
    if (edges.length > 200001) throw Error('蜡烛数量过多，请降低密度')
  }
  const n = Math.min(b - a + 1, Math.max(1, Math.round((edges.length - 1) * s.density)))
  return Array.from({ length: n }, (_, i) =>
    s.density === 1 ? edges[i + 1] - 1 : a + Math.ceil(((b - a + 1) * (i + 1)) / n) - 1,
  )
}
function shape(s: TrendSegment, t: number) {
  const b = s.bounce / 100,
    sin = Math.sin(Math.PI * t)
  switch (s.trend) {
    case '缓慢上涨':
    case '缓慢阴跌':
      return [t ** 1.4, 0]
    case '快速拉升':
      return [t ** 3, 0]
    case '暴涨':
    case '暴跌':
      return [t ** 5, 0]
    case '断崖式下跌':
      return [clamp((t - 0.38) * 5) * 0.85 + 0.15 * t, Math.sin(t * 8) * b * 0.22]
    case '高位震荡':
      return [1 - (1 - t) ** 4, sin * b]
    case '低位筑底':
      return [t, -sin * b]
    case '冲高回落':
      return [t, sin * (0.2 + b)]
    case '探底回升':
      return [t * t, -sin * (0.14 + b)]
    case 'V 型反转':
      return [Math.max(0, 2 * t - 1), -(1 - Math.abs(2 * t - 1)) * (0.3 + b)]
    case '趋势突破':
      return [Math.max(0, (t - 0.6) * 2.5), 0]
    case '自定义走势': {
      const values = [0, ...s.points, 0],
        x = t * (values.length - 1),
        i = Math.floor(x)
      return [t, ((values[i] || 0) * (1 - x + i) + (values[i + 1] || 0) * (x - i)) / 100]
    }
    default:
      return [t, 0]
  }
}
export function generate(p: Project, list = ranges(p).list) {
  const candles: CandleData[] = [],
    stats: { peak: number; floor: number; dd: number }[] = []
  let start = p.life.initial,
    peak = start,
    floor = start,
    dd = 0
  for (const e of p.events)
    if (e.date < p.life.start || e.date > p.life.end) throw Error(e.title + ' 不在人生日期范围')
  for (const s of list) {
    const end = finish(s, start),
      steps = dates(p, s),
      n = steps.length,
      r = random(s.seed)
    if (candles.length + n > 200000) throw Error('项目超过 20 万根 K 线')
    if (!Number.isFinite(end) || end > 1e12) throw Error('目标指数超出上限')
    const side = s.trend.includes('横盘'),
      amp = ((start * s.volatility) / 100) * (s.trend === '窄幅横盘' ? 0.5 : 1)
    if (side && Math.abs(end - start) > amp + 1e-8)
      throw Error(s.name + ' 目标超出横盘范围，请调整波动或目标')
    const edits = p.events.filter((e) => e.affects && e.date >= s.start && e.date <= s.end)
    let prev = start,
      localPeak = start,
      noise = 0,
      last = day(s.start) - 1
    for (let i = 0; i < n; i++) {
      const t = (i + 1) / n,
        [f, g] = shape(s, t),
        date = iso(steps[i]),
        touch = edits.filter((e) => day(e.date) > last && e.date <= date)
      last = steps[i]
      noise = noise * 0.68 + (r() - 0.5) * 1.25
      const wave =
        Math.sin(t * s.frequency * 2 * Math.PI) * 0.62 +
        noise +
        (s.trend.includes('震荡') ? Math.sin(t * s.frequency * 4 * Math.PI) * s.bounce * 0.015 : 0)
      let close = i === n - 1 ? end : start + (end - start) * f + g * start + amp * wave
      if (s.trend.startsWith('单边')) close = start + (end - start) * t
      const bound = s.drawdown ?? 1
      const lo = Math.max(0, localPeak * (1 - bound), side ? start - amp : 0),
        hi = Math.min(side ? start + amp : Infinity, bound < 1 ? end / (1 - bound) : Infinity)
      if (lo > hi + 1e-7) throw Error(s.name + ' 回撤限制与目标冲突')
      close = clamp(close, lo, hi)
      for (const e of touch) close *= 1 + e.impact / 100
      const wick = Math.min(amp * 0.38, start * 0.035)
      const generated = {
        open: prev,
        close,
        high: Math.min(hi, Math.max(prev, close) + r() * wick),
        low: Math.max(lo, Math.min(prev, close) - r() * wick),
        volume: Math.round(
          (0.4 + r()) *
            1000 *
            (1 + (Math.abs(close - prev) / Math.max(prev, 1)) * 12) *
            (touch.length ? 2 : 1),
        ),
        locked: false,
      }
      const c = { ...(s.overrides[date] ?? generated), date, segment: s.id }
      if (
        (touch.length && Math.abs(c.close - close) > 1e-6) ||
        (i === n - 1 && Math.abs(c.close - end) > 1e-6) ||
        c.low < lo - 1e-6 ||
        c.high > hi + 1e-6 ||
        c.close < c.high * (1 - bound) - 1e-6
      )
        throw Error(s.name + ' ' + date + ' 事件或手动值与目标、波动或回撤限制冲突')
      if (
        c.high < Math.max(c.open, c.close) - 1e-7 ||
        c.low > Math.min(c.open, c.close) + 1e-7 ||
        (!i && Math.abs(c.open - start) > 1e-6)
      )
        throw Error(date + ' OHLC 或首根开盘不合法')
      candles.push(c)
      localPeak = Math.max(localPeak, c.high)
      peak = Math.max(peak, c.high)
      floor = Math.min(floor, c.low)
      dd = Math.max(dd, 1 - c.low / peak)
      stats.push({ peak, floor, dd })
      prev = c.close
    }
    start = end
  }
  return { candles, stats }
}
