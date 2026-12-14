import { _electron } from 'playwright-core'
import fs from 'node:fs/promises'
import path from 'node:path'
import assert from 'node:assert/strict'
await fs.mkdir('.verification', { recursive: true })
const root = await fs.mkdtemp(path.resolve('.verification/交互 验收-'))
const target = path.join(root, '三段 人生.lkproj')
const executablePath = path.resolve(
  process.argv.includes('--dir')
    ? 'delivery/win-unpacked/LifeKLineStudio.exe'
    : '.verification/安装 复测-1.3/LifeKLineStudio.exe',
)
async function launch(args: string[]) {
  const app = await _electron.launch({
    executablePath,
    args,
    env: { ...process.env, PORTABLE_EXECUTABLE_DIR: root } as Record<string, string>,
    timeout: 120000,
  })
  const page = await app.firstWindow({ timeout: 60000 })
  page.setDefaultTimeout(30000)
  page.on('dialog', (d) => d.accept())
  page.on('pageerror', (e) => console.error('pageerror', e))
  await app.evaluate('globalThis.__name=x=>x')
  await page.evaluate('globalThis.__name=x=>x')
  await app.evaluate(({ dialog }, target) => {
    Object.assign(dialog, {
      showSaveDialog: async () => ({ filePath: target, canceled: false }),
      showOpenDialog: async () => ({ filePaths: [target], canceled: false }),
      showMessageBoxSync: () => 1,
    })
  }, target)
  return { app, page }
}
const { app, page } = await launch([])
try {
  await page.waitForSelector('.feature')
  await page.keyboard.press('Control+n')
  console.log('New dialog')
  await page.locator('.ant-modal input').first().fill('三段人生')
  await page.locator('.ant-modal .ant-btn-primary').click()
  await page.waitForSelector('.viewport')
  console.log('New project')
  const tab = (label: string) => page.locator('nav button').filter({ hasText: label }).click()
  const add = () => page.locator('.library .title button').click()
  await page.locator('.inspector select').first().selectOption({ label: '单边上涨' })
  await page.locator('.bigNumber input').fill('36')
  await add()
  console.log('added stage')
  await page.waitForSelector('.stage:nth-child(2)')
  await add()
  await page.waitForSelector('.stage:nth-child(3)')
  await page.locator('.inspector select').first().selectOption({ label: '单边下跌' })
  await page.locator('.bigNumber input').fill('-22')
  await tab('素材')
  await page.locator('.drop input').setInputFiles(['examples/media/dawn.jpg', 'examples/media/night.jpg'])
  await page.waitForSelector('.library .item:nth-of-type(2)', { timeout: 3000 }).catch(() => {})
  await page.waitForFunction(() => document.querySelectorAll('.library .item').length === 2)
  await tab('事件')
  await add()
  const start = new Date().getFullYear() + '-02-18'
  await page.locator('.inspector input[type=date]').fill(start)
  await page.locator('.inspector select').first().selectOption({ label: '重大' })
  await page.locator('.inspector .item').first().click()
  await tab('特效')
  await page.locator('.preset').filter({ hasText: '光线扫描' }).click()
  await page.locator('.play').click()
  await page.waitForTimeout(1100)
  await page.locator('.play').click()
  console.log('播放', await page.locator('.playerBar b').first().textContent())
  await page.keyboard.press('Control+s')
  await page.waitForFunction(() => document.querySelector('.saved')?.textContent?.includes('已保存'))
  const inspect = await page.evaluate(async () => {
    const api = window.studio.invoke,
      idx = await api('index')
    const { p } = (await api('open', 'recent', idx.recent[0].id))!
    await api('save', { ...p, name: '草稿测试' }, 'draft')
    const draft = await api('open', 'draft', p.id)
    await api('save', p, 'save')
    const row = (await api('index')).recent[0]
    const backup = await api('open', 'backup', row.id)
    return {
      name: p.name,
      trends: p.segments.map((s) => [s.trend, s.change]),
      date: p.events[0].date,
      display: p.events[0].display,
      photos: p.events[0].images.length,
      fx: p.clips.find((c) => c.kind === '特效')?.mode,
      music: p.clips.find((c) => c.kind === '音乐')?.asset,
      draft: draft?.p.name,
      backup: backup?.p.name,
    }
  })
  console.log(inspect)
  assert.deepEqual(inspect, {
    name: '三段人生',
    trends: [
      ['单边上涨', 36],
      ['窄幅横盘', 0],
      ['单边下跌', -22],
    ],
    date: start,
    display: '全屏电影',
    photos: 1,
    fx: '光线扫描',
    music: 'bgm',
    draft: '草稿测试',
    backup: '三段人生',
  })
} finally {
  await app.close()
}
const session = await launch([target])
try {
  const w = session.page
  await w.waitForSelector('.viewport')
  assert.equal(await w.locator('.stage').count(), 3)
  await w.locator('[title="独立预览窗口"]').click()
  await session.app.waitForEvent('window', { timeout: 6000 }).catch(() => {})
  assert.equal(session.app.windows().length, 2)
  const result = await w.evaluate(async () => {
    const api = window.studio.invoke
    const { p } = (await api('open', 'recent', (await api('index')).recent[0].id))!
    const cfg = { filename: '测试', quick: false, bitrate: 0, crf: 18, audioBitrate: 192 }
    await api('directory', 'exports')
    return await api('enqueue', p, cfg)
  })
  const wait = async (id: string, frames = false) => {
    for (let i = 0; i < 400; i++) {
      const job = await w.evaluate(
        async (id) => (await window.studio.invoke('jobs')).find((j) => j.id === id)!,
        id,
      )
      if (job.ended || (frames && job.done)) return job
      await w.waitForTimeout(500)
    }
    throw Error('任务超时')
  }
  const failed = await wait(result.id)
  console.log(failed.status, failed.log.join(' ').slice(0, 150))
  assert.equal(failed.status, 'failed')
  await session.app.evaluate(({ dialog }, root) => {
    Object.assign(dialog, { showOpenDialog: async () => ({ filePaths: [root], canceled: false }) })
  }, root)
  const id = await w.evaluate(async (id) => {
    const api = window.studio.invoke
    await api('directory', 'exports')
    await api('task', id, 'retry')
    return (await api('jobs'))[0].id
  }, result.id)
  assert.ok((await wait(id, true)).done > 0)
  await w.evaluate((id) => window.studio.invoke('task', id, 'cancel'), id)
  const canceled = await wait(id)
  assert.equal(canceled.status, 'canceled')
  await assert.rejects(fs.stat(canceled.path))
  console.log('重启打开、独立预览、失败、重试、运行中取消通过')
} finally {
  await session.app.evaluate(({ app }) => app.exit(0)).catch(() => {})
}
