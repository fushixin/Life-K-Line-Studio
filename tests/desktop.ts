import { _electron } from 'playwright-core'
import path from 'node:path'
import fs from 'node:fs/promises'
import assert from 'node:assert/strict'
import { parseProject, event, clip } from '../src/model'
import sample from '../examples/project.json'
import { execFileSync } from 'node:child_process'
const full = process.argv.includes('--full')
await fs.mkdir('.verification', { recursive: true })
const root = await fs.mkdtemp(path.resolve('.verification', full ? '完整 导出-' : '项目 验收-'))
await fs.mkdir('output', { recursive: true })
const file = path.join(root, '回忆 时光.lkproj')
const executablePath = path.resolve(
  process.argv.includes('--setup')
    ? '.verification/安装 复测-1.3/LifeKLineStudio.exe'
    : 'delivery/win-unpacked/LifeKLineStudio.exe',
)
const env = {
  ...process.env,
  PORTABLE_EXECUTABLE_DIR: root,
  PATH: process.env.SystemRoot + '\\System32;' + process.env.SystemRoot,
}
delete (env as NodeJS.ProcessEnv).Path
const app = await _electron.launch({ executablePath, env: env as Record<string, string>, timeout: 140000 })
const page = await app.firstWindow({ timeout: 30000 })
page.on('pageerror', (e) => console.error('pageerror', e))
page.on('console', (m) => {
  if (m.type() === 'error') console.error(m.text().slice(0, 300))
})
page.setDefaultTimeout(12000)
try {
  await app.evaluate('globalThis.__name = x=>x')
  await page.evaluate('globalThis.__name = x=>x')
  await app.evaluate(
    ({ dialog }, paths) => {
      Object.assign(dialog, {
        showSaveDialog: async () => ({ canceled: false, filePath: paths.file }),
        showOpenDialog: async () => ({ canceled: false, filePaths: [paths.root] }),
        showMessageBoxSync: () => 1,
      })
    },
    { root, file },
  )
  await page.waitForSelector('.feature')
  console.log('HOME', await page.evaluate(() => document.body.innerText.slice(0, 200)))
  await page.screenshot({ path: path.join(root, 'home.png') })
  await page.evaluate(() => window.studio.invoke('directory', 'exports'))
  await page.locator('.demoButton').click()
  await page.waitForSelector('.viewport')
  await page.waitForTimeout(900)
  await page.screenshot({ path: path.join(root, 'editor.png') })
  await page.locator('nav button').filter({ hasText: '素材' }).click()
  await page
    .locator('.drop input[type=file]')
    .setInputFiles(['examples/media/dawn.jpg', 'examples/media/moon.jpg', 'examples/media/chime.wav'])
  await page.waitForFunction(
    () =>
      document.body.innerText.includes('chime.wav') ||
      document.querySelectorAll('.library .item').length >= 6,
  )
  await page.waitForTimeout(600)
  await page.keyboard.press('Control+s')
  await page.waitForFunction(() => document.querySelector('.saved')?.textContent?.includes('已保存'))
  const p = await page.evaluate(async () => {
    const index = await window.studio.invoke('index')
    return (await window.studio.invoke('open', 'recent', index.recent[0].id))!.p
  })
  console.log(
    'REOPEN',
    p.assets.map((a) => a.name),
  )
  assert.equal(p.assets.length, 9)
  const q = parseProject({ ...sample, id: p.id })
  if (!full) {
    q.intro.enabled = false
    q.outro.enabled = false
    q.video.target = 3
    q.events = [
      event.parse({
        title: '重新出发',
        importance: '重大',
        date: '2010-01-10',
        id: 'chapter',
        images: ['moon'],
        duration: 1,
        display: '全屏电影',
        effect: '粒子爆发',
        sound: 'chime',
      }),
    ]
    q.clips = [
      clip.parse({ id: 'song', kind: '音乐', asset: 'echo', start: 0, name: 'echo', duration: 3 }),
      clip.parse({ id: 'caption', kind: '字幕', name: '启程', text: '从这里出发', start: 0.5, duration: 2 }),
      clip.parse({ id: 'fx', kind: '特效', mode: '光线扫描', name: '光线', start: 0, duration: 3 }),
    ]
  }
  const cfg = {
    filename: full ? 'Life-Full' : 'Life-HD',
    quick: false,
    bitrate: 0,
    crf: 18,
    audioBitrate: 192,
  }
  const job = await page.evaluate(
    async ({ q, cfg }) => {
      const api = window.studio.invoke
      const prefs = (await api('index')).prefs
      await api('settings', { ...prefs, hardware: true, threads: 6 })
      const first = await api('enqueue', q, cfg)
      const pending = await api('enqueue', q, cfg)
      await api('task', pending.id, 'cancel')
      if ((await api('jobs')).find((j) => j.id === pending.id)?.status !== 'canceled')
        throw Error('cancel failed')
      return first
    },
    { q, cfg },
  )
  await page.locator('.bar [title="渲染队列"]').click()
  console.log('JOB', job.id, job.path)
  for (let i = 0; i < 900; i++) {
    await page.waitForTimeout(1500)
    const j = await page.evaluate(
      async (id) => (await window.studio.invoke('jobs')).find((j) => j.id === id)!,
      job.id,
    )
    if (i % 8 === 0 || j.ended) console.log(j.status, j.done, j.log.at(-1)?.slice(0, 850))
    if (j.ended) {
      await fs.writeFile(path.join(root, 'job.json'), JSON.stringify({ ...j, cover: 'omitted' }, null, 2))
      assert.equal(j.status, 'done')
      const probe = execFileSync(
        'runtime/bin/ffprobe.exe',
        ['-v', 'error', '-show_streams', '-of', 'json', j.path],
        { windowsHide: true },
      )
      const streams = JSON.parse(probe.toString()).streams
      assert.ok(
        streams.some(
          (s: any) =>
            s.width === 1920 &&
            s.height === 1080 &&
            s.r_frame_rate === '60/1' &&
            s.codec_name === 'h264' &&
            +s.nb_frames === job.frames,
        ),
      )
      assert.ok(streams.some((s: any) => s.codec_name === 'aac'))
      await fs.writeFile(path.join(root, 'probe.json'), probe)
      await fs.copyFile(j.path, 'output/' + (full ? 'Desktop-Full' : 'Desktop-HD') + '.mp4')
      await fs.writeFile(path.join(root, 'ok.txt'), job.id)
      break
    }
    if (i === 899) throw Error('timeout')
  }
} finally {
  await page.evaluate(() => window.studio?.invoke('dirty', false)).catch(() => {})
  await app.close()
}
