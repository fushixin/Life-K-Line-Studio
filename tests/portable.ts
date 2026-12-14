import { chromium } from 'playwright-core'
import { spawn } from 'node:child_process'
import path from 'node:path'
import fs from 'node:fs/promises'
import { DatabaseSync } from 'node:sqlite'
import { setTimeout as sleep } from 'node:timers/promises'
import { strict as assert } from 'node:assert'
import { parseProject, clip, event } from '../src/model'
import sample from '../examples/project.json'
await fs.mkdir('.verification', { recursive: true })
await fs.mkdir('output', { recursive: true })
const root = await fs.mkdtemp(path.resolve('.verification/便携 独立-'))
const exe = path.join(root, 'LifeKLineStudio-Portable-x64.exe')
await fs.copyFile('delivery/LifeKLineStudio-Portable-x64.exe', exe)
const data = path.join(root, 'LifeKLineStudio-Data')
await fs.mkdir(path.join(data, 'database'), { recursive: true })
const db = new DatabaseSync(path.join(data, 'database/app.db'))
db.exec(
  'CREATE TABLE records(kind TEXT, id TEXT, value TEXT NOT NULL, changed INTEGER, PRIMARY KEY(kind,id))',
)
db.prepare('INSERT INTO records VALUES(?,?,?,?)').run(
  'app',
  'folders',
  JSON.stringify({ projects: root, exports: root, temporary: root, cache: root }),
  Date.now(),
)
db.close()
const env: NodeJS.ProcessEnv = { ...process.env }
delete env.Path
delete env.PORTABLE_EXECUTABLE_DIR
env.PATH = process.env.SystemRoot + '\\System32;' + process.env.SystemRoot
console.log('TEST', root)
const child = spawn(exe, ['--remote-debugging-port=0', '--remote-debugging-address=127.0.0.1'], {
  windowsHide: true,
  env,
  stdio: 'ignore',
})
const portFile = path.join(data, 'DevToolsActivePort')
let address = ''
for (let i = 0; i < 180; i++) {
  await sleep(1000)
  if (child.exitCode !== null) throw Error('启动器退出 ' + child.exitCode)
  const [port, route] = (await fs.readFile(portFile, 'utf8').catch(() => '')).trim().split(/\r?\n/)
  if (port && route) {
    address = 'ws://127.0.0.1:' + port + route
    break
  }
}
assert.ok(address, '未找到本次进程的本机测试连接')
const browser = await chromium.connectOverCDP(address)
const ctx = browser.contexts()[0]
const page = ctx.pages()[0] || (await ctx.waitForEvent('page'))
try {
  await page.waitForSelector('.feature', { timeout: 60000 })
  await page.evaluate('globalThis.__name=x=>x')
  const folders = await page.evaluate(async () => (await window.studio.invoke('index')).folders)
  assert.equal(folders.exports, root)
  console.log('便携模式与启动首页通过')
  await page.locator('.loveButton').click()
  await page.waitForSelector('.stage')
  assert.equal(await page.locator('.stage').count(), 11)
  assert.match(await page.locator('.readout').innerText(), /感情温度/)
  console.log('爱情示例、11 阶段与感情温度通过')
  await page.waitForSelector('.viewport')
  await page.waitForTimeout(1000)
  await page.screenshot({ path: path.join(root, 'editor.png') })
  const p = parseProject(sample)
  p.intro.enabled = p.outro.enabled = false
  p.video.target = 3
  p.events = [
    event.parse({
      id: 'photo',
      date: '2011-05-12',
      title: '一刻',
      images: ['dawn'],
      display: '全屏电影',
      duration: 1,
    }),
  ]
  p.clips = [clip.parse({ id: 'score', name: '回声', kind: '音乐', asset: 'echo', start: 0, duration: 3 })]
  const task = await page.evaluate(async (p) => {
    const api = window.studio.invoke
    const copy = await api('create', p, 'sample')
    const config = { ...p, id: copy.p.id }
    await api('save', config, 'draft')
    const restored = await api('open', 'draft', config.id)
    return api('enqueue', restored!.p, {
      quick: false,
      filename: '便携版',
      bitrate: 0,
      crf: 18,
      audioBitrate: 192,
    })
  }, p)
  assert.equal(path.dirname(task.path), root)
  for (let i = 0; i < 300; i++) {
    await sleep(1000)
    const job = await page.evaluate(
      async (id) => (await window.studio.invoke('jobs')).find((j) => j.id === id)!,
      task.id,
    )
    if (i % 10 === 0 || job.ended) console.log(job.status, job.done, job.log.at(-1))
    if (job.ended) {
      await fs.writeFile(path.join(root, 'job.json'), JSON.stringify({ ...job, cover: '' }, null, 2))
      assert.equal(job.status, 'done')
      assert.equal(job.done, 180)
      await fs.copyFile(job.path, 'output/Portable-HD.mp4')
      console.log('PASS', job.path)
      break
    }
    if (i === 299) throw Error('渲染超时')
  }
} finally {
  await page.evaluate(() => window.studio.invoke('dirty', false)).catch(() => {})
  await page.evaluate(() => window.studio.invoke('window', 'close')).catch(() => {})
  await browser.close()
}
