import { createApp } from '../server/index'
import express from 'express'
import { once } from 'node:events'
import { chromium } from 'playwright-core'
import { ensureBrowser } from '@remotion/renderer'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
const exe = await ensureBrowser()
if (!('path' in exe) || !exe.path) throw Error('没有本地浏览器')
const port = 17952,
  url = 'http://127.0.0.1:' + port
const app = createApp(port)
app.use(express.static('dist'))
const server = app.listen(port, '127.0.0.1')
await once(server, 'listening')
const ids = new Set<string>()
const browser = await chromium.launch({ executablePath: exe.path, headless: true, timeout: 90000 })
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const errors: string[] = []
  page.on('pageerror', (e) => {
    console.log('error', e)
    errors.push(e.message)
  })
  page.on('console', (e) => {
    if (['error', 'warning'].includes(e.type())) console.log(e.text().slice(0, 400))
  })
  page.on('response', (r) => {
    if (!r.ok() && r.status() !== 304) console.log('HTTP', r.status(), r.url())
    if (r.url().endsWith('/api/projects') && r.request().method() === 'POST')
      ids.add(r.request().postDataJSON().project.id)
  })
  page.on('dialog', (d) => d.accept(d.type() === 'prompt' ? '新建测试项目' : undefined))
  await page.goto(url, { waitUntil: 'networkidle', timeout: 90000 })
  await page.waitForSelector('.canvas svg', { timeout: 15000 })
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(700)
  await page.screenshot({ path: 'output/editor.png' })
  await page.locator('.canvas').screenshot({ path: 'output/preview.png' })
  await page.setViewportSize({ width: 1280, height: 760 })
  await page.screenshot({ path: 'output/small.png' })
  if (!process.argv.includes('--shot')) {
    const name = page.locator('.inspector input').first()
    await name.fill('新阶段名字')
    await page.getByTitle('保存 Ctrl+S').click()
    await page.waitForTimeout(900)
    await page.reload({ waitUntil: 'networkidle' })
    assert.equal(await name.inputValue(), '新阶段名字')
    await page.getByTitle('播放', { exact: true }).click()
    await page.waitForTimeout(850)
    await page.getByTitle('暂停', { exact: true }).click()
    await page.getByText('事件', { exact: true }).first().click()
    await page.getByText('告别熟悉的城市', { exact: true }).first().click()
    await page.waitForTimeout(800)
    await page.screenshot({ path: 'output/event.png' })
    await page.getByText('项目', { exact: true }).first().click()
    const download = page.waitForEvent('download')
    await page.getByText('打包当前项目').click()
    const f = await download
    await page
      .locator('input[accept=".zip"]')
      .first()
      .setInputFiles(await f.path())
    await page.waitForTimeout(1400)
    assert.ok(ids.size >= 2)
    await page.getByText('项目', { exact: true }).first().click()
    await page.getByText('新建项目', { exact: true }).first().click()
    await page.waitForTimeout(900)
    assert.equal(await page.locator('.ratio select').inputValue(), '9:16')
    await page.getByText('事件', { exact: true }).first().click()
    await page.getByText('添加', { exact: true }).click()
    await page.locator('.inspector select').first().selectOption('重大')
    await page
      .locator('.inspector input[type=file]')
      .setInputFiles(['examples/media/dawn.jpg', 'examples/media/night.jpg'])
    await page.waitForSelector('.inspector .item img')
    await page.waitForTimeout(800)
    assert.equal(await page.locator('.inspector .item img').count(), 2)
    assert.equal(await page.locator('.inspector select').nth(1).inputValue(), '全屏电影')
    await page.locator('.inspector input[type=number]').first().fill('99')
    await page.locator('.work .warning').waitFor()
    await page.waitForTimeout(900)
    await page.reload({ waitUntil: 'networkidle' })
    await page.locator('.work .warning').waitFor()
    await page.getByText('事件', { exact: true }).first().click()
    await page.locator('.inspector input[type=number]').first().fill('3')
    await page.locator('.canvas svg').first().waitFor()
    console.log('新项目多图绑定、重大事件、时长冲突拦截和 IndexedDB 草稿恢复通过')
    await page.screenshot({ path: 'output/portrait-editor.png' })
    await page.getByText('导出视频', { exact: true }).first().click()
    await page.waitForSelector('.export')
    await page.screenshot({ path: 'output/export.png' })
    assert.deepEqual(errors, [])
    console.log('编辑、保存重开、播放、事件跳转、ZIP 导入导出、竖屏新建和导出设置通过')
  }
} finally {
  await browser.close()
  server.close()
  for (const id of ids)
    if (/^[\da-f-]{36}$/.test(id)) await fs.rm('.studio/projects/' + id, { recursive: true, force: true })
}
