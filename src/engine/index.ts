import { references, type Project } from '../model'
import { clamp, day, generate, iso, ranges } from './candles'
export * from './candles'
export type TimelineMapping = ReturnType<typeof plan>
export function plan(p: Project) {
  references(p)
  const { list, gaps } = ranges(p),
    { candles, stats } = generate(p, list)
  const intro = p.intro.enabled ? p.intro.duration : 0,
    outro = p.outro.enabled ? p.outro.duration : 0
  const blocks = list.map((s) => ({ s, a: day(s.start), b: day(s.end) + 1, len: s.duration / s.speed, x: 0 }))
  let total = 0
  for (const b of blocks) {
    b.x = total
    total += b.len
  }
  const base = (date: string) => {
    const n = day(date),
      b = blocks.find((b) => b.a <= n && n < b.b)
    if (!b) throw Error(date + ' 不在人生时间轴内')
    return b.x + (b.len * (n - b.a)) / (b.b - b.a)
  }
  const stops: { id: string; x: number; t: number; len: number }[] = []
  const starts: Record<string, number> = {}
  const events = [...p.events].sort((a, b) => a.date.localeCompare(b.date))
  const bound = (key?: string) =>
    events.find((e) => e.id === key)?.date ?? list.find((s) => s.id === key)?.start
  for (const e of events) if (e.pause) stops.push({ id: e.id, x: base(e.date), len: e.duration, t: 0 })
  const pauses = p.clips.filter((c) => c.kind === '图片' && c.pause)
  for (const c of pauses) {
    const d = bound(c.bind) ?? c.date
    if (d) stops.push({ id: c.id, x: base(d), len: c.duration, t: 0 })
  }
  const fixed =
    intro +
    outro +
    stops.reduce((n, s) => n + s.len, 0) +
    pauses.filter((c) => !c.bind && !c.date).reduce((n, c) => n + c.duration, 0)
  const scale = p.video.target === null ? 1 : (p.video.target - fixed) / total
  if (scale <= 0) throw Error('片头、片尾和暂停共 ' + fixed.toFixed(2) + ' 秒，请延长目标时长')
  const timelineEnd = intro + total * scale
  stops.sort((a, b) => a.x - b.x)
  function arrange() {
    let at = intro
    for (const s of stops) {
      s.t = at + s.x * scale
      at += s.len
    }
  }
  arrange()
  function position(t: number) {
    let dt = t - intro
    for (const s of stops) {
      if (t < s.t) break
      if (t < s.t + s.len) return s.x
      dt -= s.len
    }
    return clamp(dt / scale, 0, total)
  }
  for (const c of pauses.filter((c) => !c.bind && !c.date).sort((a, b) => a.start - b.start)) {
    if (
      c.start < intro ||
      c.start > timelineEnd + stops.reduce((n, s) => n + s.len, 0) ||
      stops.some((s) => s.t <= c.start && c.start < s.t + s.len)
    )
      throw Error(c.name + ' 暂停位置与片头、片尾或其他暂停冲突')
    stops.push({ id: c.id, x: position(c.start), len: c.duration, t: 0 })
    stops.sort((a, b) => a.x - b.x)
    arrange()
  }
  const toTime = (x: number) => intro + x * scale + stops.reduce((n, s) => n + (s.x < x ? s.len : 0), 0)
  const seek = (d: string) => toTime(base(d))
  let lastDate = '',
    next = 0,
    latest = 0
  for (const e of events) {
    if (e.display !== '照片墙') {
      const lengths = e.images.map((id) => e.styles[id]?.seconds ?? 0),
        fixed = lengths.reduce((a, b) => a + b, 0)
      if (fixed > e.duration + 1e-6 || (lengths.includes(0) && fixed >= e.duration - 1e-6))
        throw Error(e.title + ' 图片停留超出事件，请延长展示时间')
    }
    const time = stops.find((s) => s.id === e.id)?.t ?? seek(e.date)
    starts[e.id] = lastDate === e.date ? Math.max(next, time) : time
    if (e.pause && starts[e.id] > time + 1e-6) throw Error('同日暂停事件请排在连续播放事件之前')
    lastDate = e.date
    next = starts[e.id] + e.duration
    latest = Math.max(latest, next)
  }
  for (const b of blocks) starts[b.s.id] = toTime(b.x)
  for (const c of p.clips) {
    starts[c.id] =
      stops.find((s) => s.id === c.id)?.t ?? (c.bind ? starts[c.bind] : c.date ? seek(c.date) : c.start)
    latest = Math.max(latest, starts[c.id] + c.duration - (['音乐', '音效'].includes(c.kind) ? outro : 0))
  }
  const end = timelineEnd + stops.reduce((n, s) => n + s.len, 0)
  if (p.video.target !== null && latest > end + 1e-5)
    throw Error('事件或片段超出正片 ' + (latest - end).toFixed(2) + ' 秒，请调整位置、时长或选择自动时长')
  const duration = Math.max(end, latest) + outro
  if (duration > 7200) throw Error('视频总时长超过 2 小时')
  const durations: Record<string, number> = {}
  blocks.forEach(
    ({ s }, i) =>
      (durations[s.id] = (i + 1 < blocks.length ? starts[blocks[i + 1].s.id] : end) - starts[s.id]),
  )
  for (const c of [...p.events, ...p.clips]) durations[c.id] = c.duration
  const dates = candles.map((c) => day(c.date))
  function at(t: number) {
    const x = position(t),
      b = blocks.find((b) => x < b.x + b.len) ?? blocks.at(-1)!
    const value = Math.min(b.b - 0.00000001, b.a + (b.b - b.a) * clamp((x - b.x) / b.len) + 1e-9)
    let lo = 0,
      hi = dates.length - 1
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      if (dates[mid] < Math.floor(value)) lo = mid + 1
      else hi = mid
    }
    const start = lo ? dates[lo - 1] + 1 : day(p.life.start),
      c = candles[lo]
    const progress = x >= total - 1e-8 ? 1 : clamp((value - start) / (dates[lo] + 1 - start))
    const price = c.open + (c.close - c.open) * progress
    return {
      date: iso(value),
      index: lo,
      progress,
      price,
      change: 100 * (price / p.life.initial - 1),
      s: b.s,
      c,
      paused: stops.some((s) => s.t <= t && t < s.t + s.len),
    }
  }
  return {
    candles,
    stats,
    list,
    gaps,
    starts,
    durations,
    at,
    seek,
    intro,
    outro,
    end,
    duration,
    frames: Math.ceil(duration * p.video.fps - 1e-6),
  }
}
export function check(p: Project) {
  try {
    return { map: plan(p), error: '' }
  } catch (e) {
    return { map: null, error: (e as Error).message }
  }
}
