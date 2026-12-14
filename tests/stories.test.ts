import { test } from 'node:test'
import assert from 'node:assert/strict'
import { plan, day } from '../src/engine'
import { storyKinds, parseProject } from '../src/model'
import {
  loveDemo,
  loveSample,
  stories,
  metric,
  makeStory,
  setKind,
  storyStats,
  eventTypes,
} from '../src/stories'
import sample from '../examples/project.json'
const media = parseProject(sample).assets
for (const kind of storyKinds)
  test(kind + '脚本和空白项目', () => {
    const profile = stories[kind]
    const input = { ...loveDemo, kind, metric: '' }
    for (const assets of [[], media]) {
      const p = makeStory(input, assets),
        m = plan(p)
      assert.equal(p.events.length, profile.chapters.length)
      assert.equal(m.gaps.length, 0)
      assert.equal(m.duration, 45)
      assert.equal(metric(p), profile.metric)
      assert.equal(p.assets.length, assets.length)
      assert.equal(p.events[0].date, p.life.start)
      assert.equal(p.events.at(-1)?.date, p.life.end)
      assert.ok(p.clips.every((c) => m.starts[c.id] + c.duration <= m.duration + 1e-6))
      assert.equal(storyStats(p, m).last, profile.chapters.at(-1)![1])
    }
    const p = makeStory({ ...input, script: false }, media)
    assert.equal(p.events.length, 0)
    assert.deepEqual(
      p.assets.map((a) => a.id),
      ['bgm'],
    )
    assert.deepEqual(
      p.clips.map((c) => [c.kind, c.asset, c.start, c.duration]),
      [['音乐', 'bgm', 0, 45]],
    )
    assert.equal(plan(p).gaps.length, 0)
    for (const script of [true, false]) {
      const silent = makeStory({ ...input, script, music: false }, media)
      assert.ok(!silent.assets.some((a) => a.type === '音乐'))
      assert.ok(!silent.clips.some((c) => c.kind === '音乐'))
      assert.equal(plan(silent).duration, 45)
      const musicOnly = makeStory({ ...input, script, media: false }, media)
      assert.deepEqual(
        musicOnly.assets.map((a) => a.id),
        ['bgm'],
      )
      assert.deepEqual(
        musicOnly.clips.filter((c) => c.kind === '音乐').map((c) => c.asset),
        ['bgm'],
      )
      assert.equal(plan(musicOnly).duration, 45)
    }
  })
test('爱情阶段、相伴时长和实际回撤', () => {
  const p = loveSample(media),
    m = plan(p)
  const { days, peak, last, dd } = storyStats(p, m)
  assert.equal(days, 1461)
  assert.equal(peak, Math.max(...m.candles.map((c) => c.high)))
  assert.equal(last, 5)
  let high = p.life.initial,
    loss = 0
  for (const c of m.candles) {
    high = Math.max(high, c.high)
    loss = Math.max(loss, 1 - c.low / high)
  }
  assert.equal(dd, loss)
  assert.ok(p.clips.filter((c) => c.kind === '字幕').every((c) => c.y === 92))
  assert.equal(p.events[3].animationOut, '胶片燃烧')
  assert.equal(p.events[10].animationOut, '粒子消散')
  assert.equal(p.clips.find((c) => c.kind === '音乐')!.duration, m.starts[p.segments[10].id])
  assert.equal(p.events.filter((e) => e.images.length > 0).length, 4)
  assert.equal(p.segments.length, 11)
  assert.ok(p.segments.slice(1).every((s, i) => day(s.start) === day(p.segments[i].end) + 1))
})
test('旧项目保留内容并切换故事类型', () => {
  const p = parseProject(sample),
    old = structuredClone(p)
  assert.equal(metric(p), '人生指数')
  p.settings.customCategories = '初次约会、旅行,旅行，分别'
  setKind(p, '爱情')
  assert.equal(metric(p), '感情温度')
  assert.deepEqual(eventTypes(p).slice(0, 3), ['初次约会', '旅行', '分别'])
  p.settings.metric = '心动指数'
  setKind(p, '友情')
  assert.equal(metric(p), '心动指数')
  assert.deepEqual(p.events, old.events)
  assert.deepEqual(p.assets, old.assets)
  assert.deepEqual(p.clips, old.clips)
})
test('短故事可选自由创作', () => {
  const input = { ...loveDemo, end: '2021-05-22' }
  assert.throws(() => makeStory(input), /11 个自然日/)
  assert.equal(
    storyStats(makeStory({ ...input, script: false }), plan(makeStory({ ...input, script: false }))).days,
    2,
  )
  assert.throws(() => makeStory({ ...input, end: '2021-05-01' }), /起止日期/)
})
