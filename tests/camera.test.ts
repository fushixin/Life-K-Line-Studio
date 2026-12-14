import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cameras, clip, parseProject, effects } from '../src/model'
import { evaluateShot, defaultKeys, interpolateKeys, resolveShot, still } from '../src/engine/camera'
import { plan } from '../src/engine'
import { loveSample, storySample } from '../src/stories'
import sample from '../examples/project.json'
const p = loveSample(parseProject(sample).assets),
  m = plan(p)
const shots = p.clips.filter((c) => c.kind === '镜头')
test('爱情示例包含 2700 帧及 11 段绑定镜头和 12 个特效', () => {
  assert.deepEqual(p.video, { width: 1920, height: 1080, fps: 60, target: 45 })
  assert.equal(m.frames, 2700)
  assert.equal(shots.length, 11)
  assert.equal(p.clips.filter((c) => c.kind === '特效').length, 12)
  for (const [i, c] of shots.entries()) {
    assert.equal(c.bind, p.events[i].id)
    assert.equal(m.starts[c.id], m.starts[p.events[i].id])
    assert.equal(c.duration, p.events[i].duration)
  }
  assert.equal(shots.filter((c) => c.pointsCamera.length).length, 2)
})
test('镜头关键帧支持曲线、边界停留及数据校验', () => {
  const keys = defaultKeys()
  assert.deepEqual(interpolateKeys(keys, 0.55, '柔和'), keys[1])
  assert.equal(interpolateKeys(keys, 0.275, '线性').x, 44)
  assert.ok(interpolateKeys(keys, 0.275, '渐快').x > interpolateKeys(keys, 0.275, '渐慢').x)
  assert.equal(interpolateKeys([keys[1]], 0, '柔和').scale, 1.34)
  assert.equal(interpolateKeys([], 0, '线性').scale, 1)
  for (const pointsCamera of [
    [keys[1], keys[1]],
    [keys[2], keys[0]],
    [{ ...keys[1], at: 1.3 }],
    [{ ...keys[1], scale: -2 }],
  ])
    assert.throws(() => clip.parse({ ...shots[3], pointsCamera }))
})
test('运镜与帧率、采样顺序无关，低动态禁用冲击与平移', () => {
  const c = shots[9],
    start = m.starts[c.id]
  const samples = (fps: number) =>
    Array.from({ length: fps * 2 }, (_, i) => resolveShot(m, start + i / fps, false, c).view)
  const a = samples(30),
    b = samples(60),
    d = samples(144)
  for (let i = 0; i < a.length; i++) assert.deepEqual(a[i], b[i * 2])
  for (let i = 0; i < 12; i++) assert.deepEqual(a[i * 5], d[i * 24])
  assert.ok(Math.max(...a.map((f) => f.punch)) > 0.9)
  assert.deepEqual(resolveShot(m, start + 1.14, true, c, undefined, true).view, still)
  assert.deepEqual(resolveShot(m, start + 1.5, false, c).view, a[45])
})
test('镜头视野约束与端点连续', () => {
  for (const mode of cameras) {
    for (let i = 0; i <= 100; i++) {
      const v = evaluateShot(mode, i / 100, (3 * i) / 100, shots[3])
      assert.ok(Object.values(v).every(Number.isFinite))
      assert.ok(
        Math.abs(v.dx) <= 1 &&
          Math.abs(v.dy) <= 1 &&
          v.zoom >= 0.75 &&
          v.zoom <= 1.8 &&
          Math.abs(v.roll) <= 6,
      )
      if (i === 0 || i === 100)
        assert.ok(Math.abs(v.dx) + Math.abs(v.dy) + Math.abs(v.roll) + Math.abs(v.zoom - 1) < 1e-8)
    }
  }
})

test('连续曲线经过中间关键帧时速度连续，转向时没有过冲', () => {
  const keys = [
    { ...defaultKeys()[0], x: 15 },
    { ...defaultKeys()[0], at: 0.2, x: 35 },
    { ...defaultKeys()[0], at: 0.76, x: 90 },
    { ...defaultKeys()[0], at: 1, x: 28 },
  ]
  const x = (t: number) => interpolateKeys(keys, t, '连续').x
  const h = 1e-6
  const left = (x(0.2) - x(0.2 - h)) / h,
    right = (x(0.2 + h) - x(0.2)) / h
  assert.ok(left > 80 && Math.abs(left - right) < 0.01)
  for (let i = 0; i <= 1000; i++) assert.ok(x(i / 1000) >= 15 && x(i / 1000) <= 90)
  assert.equal(x(0.76), 90)
})

test('推拉变焦的近景与远景反向移动，滑轨贯穿左右，摇臂回看历史', () => {
  const zoom = evaluateShot('推拉变焦', 0.62, 2)
  assert.ok(zoom.depth > 0 && zoom.zoom < 1)
  assert.ok(evaluateShot('滑轨穿行', 0.3, 1).dx < 0 && evaluateShot('滑轨穿行', 0.7, 2).dx > 0)
  const crane = evaluateShot('摇臂升空', 0.66, 2)
  assert.ok(crane.dy < 0 && crane.history > 0)
})

test('五部示例各阶段的镜头和特效完整衔接，末帧不侵入片尾', () => {
  const life = parseProject(sample)
  const scripts = [
    life,
    ...(['友情', '亲情', '事业', '情绪'] as const).map((k) => storySample(k, life.assets)),
  ]
  for (const p of scripts) {
    const m = plan(p)
    assert.equal(p.intro.template, '银幕序章')
    for (const s of p.segments) {
      const shot = p.clips.filter((c) => c.bind === s.id && c.kind === '镜头')
      const fx = p.clips.filter((c) => c.bind === s.id && c.kind === '特效')
      assert.equal(shot.length, 1)
      assert.equal(fx.length, 1)
      assert.ok(cameras.some((k) => k === shot[0].mode) && effects.some((k) => k === fx[0].mode))
      for (const c of [...shot, ...fx]) {
        assert.equal(m.starts[c.id], m.starts[s.id])
        assert.equal(c.duration, m.durations[s.id])
        assert.ok(m.starts[c.id] + c.duration <= m.end + 1e-6)
      }
      assert.deepEqual(resolveShot(m, m.starts[s.id] + 0.5, true, shot[0]).view, still)
    }
    for (const e of p.events.filter((e) => e.display === '全屏电影')) {
      assert.ok(
        !p.clips.some(
          (c) =>
            c.kind === '字幕' &&
            m.starts[c.id] < m.starts[e.id] + e.duration &&
            m.starts[c.id] + c.duration > m.starts[e.id],
        ),
      )
    }
  }
})
