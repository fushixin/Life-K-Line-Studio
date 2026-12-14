import type { Project, Clip } from '../model'
import type { TimelineMapping } from './index'
export function cues(p: Project, m: TimelineMapping) {
  const bank: Record<string, number[]> = {
    音乐节拍: [...p.settings.beats],
    重大事件: p.events.filter((e) => e.importance === '重大').map((e) => m.starts[e.id]),
    图片节点: [...p.events.filter((e) => e.images.length), ...p.clips.filter((c) => c.kind === '图片')].map(
      (c) => m.starts[c.id],
    ),
  }
  if (p.clips.some((c) => c.kind === '特效' && c.trigger !== '指定时间')) {
    let prev = 0
    m.candles.forEach((c, i) => {
      const last = m.stats[i - 1],
        time = m.seek(c.date),
        delta = c.close - c.open,
        rate = delta / Math.max(0.01, c.open)
      const add = (k: string) => (bank[k] ??= []).push(time)
      if (last && c.high > last.peak) add('突破历史最高')
      if (last && c.low < last.floor) add('跌破历史最低')
      if (rate > 0.08) add('大幅上涨')
      if (rate < -0.08) add('大幅下跌')
      if (prev * delta < 0) add('趋势反转')
      prev = delta
    })
  }
  for (const list of Object.values(bank)) list.sort((a, b) => a - b)
  return (c: Clip, t: number) => {
    if (c.trigger === '指定时间') return t - m.starts[c.id]
    const list = bank[c.trigger] ?? []
    let i = 0,
      j = list.length
    while (i < j) {
      const k = (i + j) >> 1
      if (list[k] <= t) i = k + 1
      else j = k
    }
    const start = list[i - 1]
    return start !== undefined && start >= m.starts[c.id] && t - start < 1 ? t - start : -1
  }
}
