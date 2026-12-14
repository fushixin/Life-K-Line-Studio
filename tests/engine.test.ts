import { test } from 'node:test'
import assert from 'node:assert/strict'
import { blank, segment, event, clip, trends } from '../src/model'
import { plan, age } from '../src/engine'
function fixture() {
  const p = blank('test')
  p.life = { ...p.life, start: '2019-12-01', end: '2020-04-30', period: '日线' }
  p.segments = [
    segment.parse({ id: 'a', name: 'A', start: p.life.start, end: '2020-02-29', change: 50 }),
    segment.parse({ id: 'b', name: 'B', start: '2020-03-01', end: p.life.end, change: -20 }),
  ]
  return p
}
test('全部走势 OHLC、种子、目标、连续性', () => {
  for (const trend of trends) {
    const p = fixture(),
      s = p.segments[0]
    s.trend = trend
    if (trend.includes('横盘')) s.change = 0
    const a = plan(p).candles
    assert.deepEqual(a, plan(p).candles)
    for (const [i, c] of a.entries()) {
      assert.ok(
        c.low >= 0 &&
          c.low <= Math.min(c.open, c.close) &&
          c.high >= Math.max(c.open, c.close) &&
          c.volume >= 0,
      )
      if (i) assert.equal(c.open, a[i - 1].close)
    }
    assert.equal(a.at(-1)!.close, s.change === 0 ? 80 : 120)
    s.seed++
    assert.deepEqual(a.slice(-61), plan(p).candles.slice(-61))
  }
})
test('跨年、闰日、空档、重叠', () => {
  const p = fixture()
  assert.equal(plan(p).candles.length, 152)
  assert.equal(age('2000-02-29', '2020-02-29'), '20')
  p.segments[1].start = '2020-02-29'
  assert.throws(() => plan(p), /重叠/)
  p.segments[1].start = '2020-03-02'
  assert.equal(plan(p).gaps.length, 1)
})
test('同日事件、图片冻结恢复、时长冲突', () => {
  const p = fixture(),
    date = '2020-02-29'
  p.events = ['x', 'y'].map((id) => event.parse({ id, title: id, date, pause: true, duration: 3 }))
  p.clips = [clip.parse({ id: 'c', kind: '字幕', name: '字', start: 0, duration: 1, bind: 'y' })]
  const m = plan(p),
    t = m.seek(date)
  assert.equal(m.starts.x, t)
  assert.equal(m.starts.y, t + 3)
  assert.equal(m.starts.c, t + 3)
  assert.equal(m.at(t).date, date)
  assert.equal(m.at(t + 5).price, m.at(t).price)
  assert.ok(m.at(t + 7).date > date)
  assert.equal(m.duration, 45)
  p.video.target = null
  assert.equal(plan(p).duration, 25)
  p.video.target = 10
  assert.throws(() => plan(p), /暂停/)
})
test('独立图片暂停、绝对目标、事件冲突校验', () => {
  const p = fixture()
  p.assets = [{ id: 'pic', name: '图', type: '图片', ext: 'png', wave: [], beats: [], group: '' }]
  p.clips = [
    clip.parse({ id: 'card', kind: '图片', name: '图', asset: 'pic', pause: true, start: 6, duration: 5 }),
  ]
  p.segments[1].mode = '结束指数'
  p.segments[1].target = 200
  const m = plan(p)
  assert.equal(m.at(6).price, m.at(10).price)
  assert.ok(m.at(12).date > m.at(6).date)
  assert.equal(m.at(45).price, 200)
  p.events = [event.parse({ id: 'impact', title: '冲突', date: p.life.end, affects: true, impact: 20 })]
  assert.throws(() => plan(p), /冲突/)
})

test('横盘全区间、归零、回撤和手动编辑约束', () => {
  const p = fixture(),
    s = p.segments[0]
  s.trend = '窄幅横盘'
  s.change = 0
  s.volatility = 4
  assert.ok(
    plan(p)
      .candles.filter((i) => i.segment === s.id)
      .every((c) => c.high <= 102 && c.low >= 98),
  )
  p.segments[1].change = -100
  assert.equal(plan(p).candles.at(-1)?.close, 0)
  p.segments[1].drawdown = 0.2
  assert.throws(() => plan(p), /回撤/)
  p.segments[1].drawdown = null
  s.overrides[s.end] = { open: 99, high: 101, low: 98, close: 101, volume: 0, locked: true }
  assert.throws(() => plan(p), /目标/)
})
test('事件默认独立、照片停留不能静默截断', () => {
  const p = fixture(),
    base = plan(p)
  p.events.push(
    event.parse({
      id: 'day',
      date: '2020-01-01',
      importance: '重大',
      duration: 2,
      title: '事件',
      pause: true,
      impact: 75,
    }),
  )
  assert.deepEqual(plan(p).candles, base.candles)
  p.assets.push({ type: '图片', id: 'test', ext: 'png', group: '', wave: [], beats: [], name: '照片' })
  p.events[0] = event.parse({ ...p.events[0], images: ['test'], styles: { test: { seconds: 3 } } })
  assert.throws(() => plan(p), /停留/)
})
test('效果触发时间、主题隔离与跨度', async () => {
  const { cues } = await import('../src/engine/triggers')
  const p = fixture(),
    base = plan(p)
  p.settings.theme = '地球 Online'
  p.settings.beats = [4, 7]
  const c = clip.parse({ id: 'cue', name: '涟漪', kind: '特效', trigger: '音乐节拍', start: 3, duration: 10 })
  p.clips.push(c)
  const m = plan(p),
    trigger = cues(p, m)
  assert.equal(trigger(c, 4.5), 0.5)
  assert.equal(trigger(c, 5.5), -1)
  assert.deepEqual(m.candles, base.candles)
  for (const a of m.candles) assert.equal(m.at(m.seek(a.date)).date, a.date)
})
