import { _electron } from 'playwright-core'
import fs from 'node:fs/promises'
import path from 'node:path'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { storyStats } from '../src/stories'
import { plan } from '../src/engine'
await fs.mkdir('.verification', { recursive: true })
await fs.mkdir('output', { recursive: true })
const root = await fs.mkdtemp(path.resolve('.verification/爱情 创作-'))
console.log(root)
const env: NodeJS.ProcessEnv = { ...process.env, PORTABLE_EXECUTABLE_DIR: root }
delete env.Path
env.PATH = process.env.SystemRoot + '\\System32;' + process.env.SystemRoot
const executablePath = path.resolve(
  process.argv.includes('--setup')
    ? '.verification/安装 复测-1.3/LifeKLineStudio.exe'
    : 'delivery/win-unpacked/LifeKLineStudio.exe',
)
const app = await _electron.launch({
  ...(process.argv.includes('--local')
    ? { executablePath: path.resolve('node_modules/electron/dist/electron.exe'), args: [path.resolve('.')] }
    : { executablePath }),
  env: env as Record<string, string>,
  timeout: 120000,
})
const page = await app.firstWindow({ timeout: 60000 })
page.setDefaultTimeout(35000)
const errors: string[] = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (m) => {
  if (m.type() === 'error') console.error(m.text().slice(0, 200))
})
try {
  await app.evaluate('globalThis.__name=x=>x')
  await page.evaluate('globalThis.__name=x=>x')
  await app.evaluate(({ dialog }, root) => {
    Object.assign(dialog, {
      showSaveDialog: async () => ({ filePath: root + '/再见 那年.lkproj', canceled: false }),
      showOpenDialog: async () => ({ filePaths: [root], canceled: false }),
      showMessageBoxSync: () => 1,
    })
  }, root)
  await page.waitForSelector('.loveButton')
  await page.screenshot({ path: path.join(root, 'home.png') })
  await page.evaluate(() => window.studio.invoke('directory', 'exports'))
  await page.keyboard.press('Control+n')
  await page.locator('.kinds button').filter({ hasText: '爱情' }).click()
  await page.locator('.storyFields input').nth(0).fill('再见 那年')
  await page.locator('.storyFields input').nth(1).fill('亲密程度')
  await page.screenshot({ path: path.join(root, 'new.png') })
  await page.locator('.ant-modal .ant-btn-primary').click()
  await page.waitForSelector('.viewport')
  assert.equal(await page.locator('.stage').count(), 11)
  await page.locator('nav button').filter({ hasText: '事件' }).click()
  await page.locator('.library .item').filter({ hasText: '热恋时期' }).click()
  await page.waitForTimeout(650)
  await page.screenshot({ path: path.join(root, 'memories.png') })
  await page.locator('nav button').filter({ hasText: '镜头' }).click()
  const shots = page.locator('.library .shotItem')
  assert.equal(await shots.count(), 11)
  await shots.filter({ hasText: '追光' }).click()
  const points = page.locator('.keyButtons button')
  assert.equal(await points.count(), 4)
  await page.getByText('在当前帧添加关键帧', { exact: true }).click()
  assert.equal(await points.count(), 5)
  await page.locator('.keyEditor .slider').nth(2).locator('input[type=number]').fill('1.44')
  await points.nth(2).click()
  await page.waitForTimeout(650)
  await page.screenshot({ path: path.join(root, 'camera.png') })
  if (process.argv.includes('--audio')) {
    for (const i of [1, 2, 1]) {
      await points.nth(i).click()
      const expected = i === 1 ? 1.505 : 1.757
      const seek = await page
        .waitForFunction(
          (expected) => {
            const a = Array.from(document.querySelectorAll('audio')).find((a) => a.src.includes('chime.wav'))
            if (
              a &&
              a.readyState >= 2 &&
              a.seekable.length &&
              a.seekable.end(0) > expected &&
              Math.abs(a.currentTime - expected) < 0.08
            )
              return { actual: a.currentTime, range: [a.seekable.start(0), a.seekable.end(0)] }
            return false
          },
          expected,
          { timeout: 10000 },
        )
        .catch(() => null)
      if (!seek)
        console.log(
          '定位检查',
          await page.evaluate(() =>
            Array.from(document.querySelectorAll('audio')).map((a) => ({
              name: a.src.split('/').at(-1)?.slice(-18),
              t: a.currentTime,
              duration: a.duration,
              state: a.readyState,
              end: a.seekable.length && a.seekable.end(0),
            })),
          ),
        )
      assert.ok(seek)
      console.log('音频定位', expected, await seek.jsonValue())
    }
  }

  await page.locator('nav button').filter({ hasText: '特效' }).click()
  assert.equal(await shots.count(), 12)
  await shots.filter({ hasText: '破裂' }).click()
  await page.waitForTimeout(450)
  await page.screenshot({ path: path.join(root, 'shock.png') })
  await page.locator('nav button').filter({ hasText: '基础' }).click()
  await page.locator('.storySummary button').click()
  await page.waitForTimeout(600)
  assert.match(await page.locator('.viewport').innerText(), /1461 天/)
  assert.match(await page.locator('.viewport').innerText(), /亲密程度/)
  await page.screenshot({ path: path.join(root, 'end.png') })
  await page.keyboard.press('Control+s')
  await page.waitForFunction(() => document.querySelector('.saved')?.textContent?.includes('已保存'))
  const saved = await page.evaluate(async () => {
    const api = window.studio.invoke
    return (await api('open', 'recent', (await api('index')).recent[0].id))!.p
  })
  assert.equal(saved.settings.metric, '亲密程度')
  assert.equal(saved.events.length, 11)
  assert.equal(saved.assets.length, 6)
  const keyshots = saved.clips.find((c) => c.name.includes('追光'))!.pointsCamera
  assert.equal(keyshots.length, 5)
  assert.equal(keyshots[2].scale, 1.44)
  console.log('11 镜头、12 特效，新增关键帧及 1.44 倍变焦重读通过')
  console.log('新建、分类、片尾、保存、重开', saved.name, storyStats(saved, plan(saved)))
  await page.locator('.bar [title="项目首页"]').click()
  await page.locator('.loveButton').click()
  await page.waitForSelector('.viewport')
  assert.equal(await page.locator('.stage').count(), 11)
  assert.match(await page.locator('.readout').innerText(), /感情温度/)
  await app.evaluate(({ dialog }, file) => {
    Object.assign(dialog, { showOpenDialog: async () => ({ filePaths: [file], canceled: false }) })
  }, path.resolve('examples/爱情故事.lkproj'))
  const q = await page.evaluate(async () => (await window.studio.invoke('open', 'file'))!.p)
  assert.equal(q.settings.story, '爱情')
  assert.equal(q.video.width, 1920)
  assert.equal(q.video.height, 1080)
  assert.equal(q.video.fps, 60)
  assert.equal(plan(q).frames, 2700)
  assert.deepEqual(errors, [])
  if (!process.argv.includes('--ui')) {
    const job = await page.evaluate(async (q) => {
      const api = window.studio.invoke
      await api('settings', { ...(await api('index')).prefs, hardware: true, threads: 6 })
      return api('enqueue', q, {
        filename: 'Love-Story',
        quick: false,
        bitrate: 0,
        crf: 18,
        audioBitrate: 192,
      })
    }, q)
    console.log(job.path)
    for (let i = 0; i < 1200; i++) {
      await page.waitForTimeout(1000)
      const j = await page.evaluate(
        async (id) => (await window.studio.invoke('jobs')).find((j) => j.id === id)!,
        job.id,
      )
      if (i % 15 === 0 || j.ended) console.log(j.status, j.done, j.log.at(-1)?.slice(0, 600))
      if (j.ended) {
        assert.equal(j.status, 'done')
        const streams = JSON.parse(
          execFileSync('runtime/bin/ffprobe.exe', ['-v', 'error', '-show_streams', '-of', 'json', j.path], {
            windowsHide: true,
          }).toString(),
        ).streams
        assert.ok(
          streams.some(
            (s: any) =>
              s.width === 1920 &&
              s.height === 1080 &&
              s.r_frame_rate === '60/1' &&
              s.codec_name === 'h264' &&
              +s.nb_frames === 2700,
          ),
        )
        assert.ok(streams.some((s: any) => s.codec_name === 'aac'))
        await fs.copyFile(j.path, 'output/Love-Story-1080p60.mp4')
        console.log('1920x1080 60fps 2700 帧 H.264 AAC 通过')
        break
      }
      if (i === 1199) throw Error('超时')
    }
  }
  assert.deepEqual(errors, [])
} catch (e) {
  await page.screenshot({ path: path.join(root, 'failure.png') }).catch(() => {})
  console.error(errors)
  throw e
} finally {
  await page.evaluate(() => window.studio.invoke('dirty', false)).catch(() => {})
  await app.close()
}
