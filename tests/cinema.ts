import { _electron } from 'playwright-core'
import path from 'node:path'
import fs from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'
import { plan } from '../src/engine'
import type { Job } from '../electron/ipc/types'

const kinds = ['人生', '友情', '亲情', '事业', '情绪']
const args = process.argv.slice(2).filter((a) => !a.startsWith('--'))
const selected = args.length ? args : kinds
assert.ok(selected.every((k) => kinds.includes(k)))
await fs.mkdir('.verification', { recursive: true })
await fs.mkdir('output', { recursive: true })
const root = await fs.mkdtemp(path.resolve('.verification/银幕-'))
console.log(root)
const app = await _electron.launch({
  executablePath: path.resolve('delivery/win-unpacked/LifeKLineStudio.exe'),
  env: { ...process.env, PORTABLE_EXECUTABLE_DIR: root } as Record<string, string>,
  timeout: 120000,
})
const page = await app.firstWindow({ timeout: 60000 })
const errors: string[] = []
page.on('pageerror', (e) => errors.push(e.message))
page.setDefaultTimeout(45000)
try {
  await app.evaluate('globalThis.__name=x=>x')
  await page.evaluate('globalThis.__name=x=>x')
  await app.evaluate(({ dialog }, root) => {
    Object.assign(dialog, {
      showOpenDialog: async () => ({ canceled: false, filePaths: [root] }),
      showMessageBoxSync: () => 1,
    })
  }, root)
  await page.waitForSelector('.feature')
  await page.screenshot({ path: path.join(root, 'home.png') })
  const folder = await page.evaluate(async () => {
    const api = window.studio.invoke
    await api('directory', 'exports')
    const index = await api('index')
    await api('settings', { ...index.prefs, hardware: true, threads: 7, cpu: 100 })
    return index.folders.exports
  })
  assert.equal(folder, root)
  const pending = new Map<string, string>()
  for (const kind of selected) {
    await page.getByRole('button', { name: '打开' + kind + '示例', exact: true }).click()
    await page.waitForSelector('.viewport')
    const n = kind === '人生' ? 6 : 5
    for (const tab of ['镜头', '特效']) {
      await page.locator('nav button').filter({ hasText: tab }).click()
      const list = page.locator('.shotItem')
      assert.equal(await list.count(), n + (tab === '特效' ? 1 : 0))
      await list.nth(tab === '镜头' ? 2 : 1).click()
      await page.waitForTimeout(450)
      await page.screenshot({ path: path.join(root, kind + tab + '.png') })
    }
    await page.locator('.bar [title="项目首页"]').click()
    await page.waitForSelector('.feature')
    const p = await page.evaluate(async () => {
      const api = window.studio.invoke
      return (await api('open', 'draft', (await api('index')).drafts[0].id))!.p
    })
    assert.equal(p.settings.story, kind)
    assert.equal(plan(p).frames, 2700)
    console.log(kind, p.name, n, '段镜头通过')
    if (process.argv.includes('--ui')) continue
    const j = await page.evaluate(
      ({ p, kind }) =>
        window.studio.invoke('enqueue', p, {
          filename: kind + '故事',
          quick: false,
          bitrate: 18,
          crf: 17,
          audioBitrate: 192,
        }),
      { p, kind },
    )
    pending.set(j.id, kind)
  }
  const deadline = Date.now() + 3 * 60 * 60 * 1000
  const failed: string[] = []
  let last = 0
  while (pending.size) {
    assert.ok(Date.now() < deadline, '渲染超时')
    await page.waitForTimeout(3000)
    const jobs: Job[] = await page.evaluate(() => window.studio.invoke('jobs'))
    for (const j of jobs) {
      const kind = pending.get(j.id)
      if (!kind) continue
      if (j.status === 'running' && Date.now() - last > 15000) {
        console.log(kind, j.done, j.log.at(-1))
        last = Date.now()
      }
      if (!j.ended) continue
      pending.delete(j.id)
      await fs.writeFile(path.join(root, kind + '.json'), JSON.stringify({ ...j, cover: '' }, null, 2))
      try {
        assert.equal(j.status, 'done', j.log.join('\n'))
        const streams = JSON.parse(
          execFileSync('runtime/bin/ffprobe.exe', ['-v', 'error', '-show_streams', '-of', 'json', j.path], {
            windowsHide: true,
          }).toString(),
        ).streams
        const v = streams.find((s: { codec_type: string }) => s.codec_type === 'video')
        const a = streams.find((s: { codec_type: string }) => s.codec_type === 'audio')
        assert.deepEqual(
          [v.codec_name, v.width, v.height, v.avg_frame_rate, +v.nb_frames, +v.duration, a.codec_name],
          ['h264', 1920, 1080, '60/1', 2700, 45, 'aac'],
        )
        assert.ok(Math.abs(+a.duration - 45) < 0.06)
        await fs.copyFile(j.path, 'output/' + kind + '故事-1080p60.mp4')
        console.log(kind, '1920×1080 60fps 2700 帧 H.264 AAC 通过', (j.ended - j.started) / 1000)
      } catch (e) {
        failed.push(kind + String(e))
      }
    }
  }
  assert.deepEqual(failed, [])
  assert.deepEqual(errors, [])
} finally {
  await page.evaluate(() => window.studio.invoke('dirty', false)).catch(() => {})
  await app.close()
}
