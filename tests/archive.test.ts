import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import path from 'node:path'
import fs from 'node:fs/promises'
import { zipSync, strToU8 } from 'fflate'
import { pack, unpack, atomic } from '../electron/services/archive'
import { uid, blank, parseProject, storyKinds } from '../src/model'
import { eventTypes, metric, sampleFile, storySample } from '../src/stories'
import { plan } from '../src/engine'
import sample from '../examples/project.json'

test('每种故事模式的示例文件与首页副本一致，素材完整且时间轴连续', async (t) => {
  const root = await fs.mkdtemp(path.resolve('故事示例-'))
  t.after(() => fs.rm(root, { recursive: true, force: true }))
  const demo = parseProject(sample)
  for (const kind of storyKinds) {
    const dir = path.join(root, uid())
    const p = await unpack('examples/' + sampleFile(kind), dir)
    const expected = kind === '人生' ? demo : storySample(kind, demo.assets)
    assert.equal(p.settings.story, kind)
    assert.equal(p.name, expected.name)
    assert.equal(metric(p), metric(expected))
    assert.deepEqual(p.life, expected.life)
    assert.deepEqual(p.video, { width: 1920, height: 1080, fps: 60, target: 45 })
    assert.deepEqual(p.assets, demo.assets)
    assert.deepEqual(
      p.events.map((e) => [e.title, e.date]),
      expected.events.map((e) => [e.title, e.date]),
    )
    assert.ok(p.events.some((e) => e.images.length))
    const music = p.clips.filter((c) => c.kind === '音乐')
    assert.equal(music.length, 1)
    assert.equal(music[0].asset, 'bgm')
    assert.equal(music[0].start, 0)
    assert.deepEqual(
      await fs.readFile(path.join(dir, 'bgm.m4a')),
      await fs.readFile('examples/media/bgm.m4a'),
    )
    assert.ok(p.clips.some((c) => c.kind === '字幕'))
    const m = plan(p)
    assert.equal(m.gaps.length, 0)
    assert.equal(m.frames, 2700)
    if (kind === '自定义') {
      assert.equal(m.candles.at(-1)?.close, 10)
      assert.ok(p.events.every((e) => eventTypes(p).includes(e.category)))
    }
  }
})

test('迁移、中文路径、素材往返与原子替换', async (t) => {
  const root = await fs.mkdtemp(path.resolve('临时 测试-'))
  t.after(() => fs.rm(root, { recursive: true, force: true }))
  const dir = path.join(root, uid())
  const p = await unpack('examples/人生行情.lkproj', dir)
  assert.equal(p.assets.length, 6)
  const name = path.join(root, '测试 项目.lkproj')
  await pack(name, p, dir, await fs.readFile(path.join(dir, 'thumbnail.png')))
  const copy = await unpack(name, path.join(root, uid()))
  assert.deepEqual({ ...copy, id: p.id }, p)
  const before = await fs.readFile(name)
  await assert.rejects(
    atomic(name, async (n) => {
      await fs.writeFile(n, 'wrong')
      throw Error('interrupted')
    }),
  )
  assert.deepEqual(await fs.readFile(name), before)
  const legacy = path.join(root, 'prev.zip')
  await fs.writeFile(
    legacy,
    zipSync({ 'project.json': strToU8(JSON.stringify({ ...blank('旧版本'), version: 0 })) }),
  )
  assert.equal((await unpack(legacy, path.join(root, uid()))).version, 1)
})
test('拒绝目录穿越、重复大小写、压缩炸弹和坏 CRC', async (t) => {
  const root = await fs.mkdtemp(path.resolve('异常包-'))
  t.after(() => fs.rm(root, { recursive: true, force: true }))
  const input = path.join(root, 'test.zip'),
    json = strToU8(JSON.stringify(blank('ok')))
  const bad = zipSync({ 'project.json': json }, { level: 0 })
  bad[45] ^= 16
  for (const data of [
    bad,
    ...['../evil', 'media/../../x', 'media/a:b.jpg', 'PROJECT.json', 'media/CON.jpg', 'media/a.png'].map(
      (n) => zipSync({ 'project.json': json, [n]: new Uint8Array(2100000) }),
    ),
  ]) {
    const dest = path.join(root, uid())
    await fs.writeFile(input, data)
    await assert.rejects(unpack(input, dest))
    await assert.rejects(fs.stat(dest))
  }
})
