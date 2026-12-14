import { createApp } from '../server/index'
import { once } from 'node:events'
import fs from 'node:fs/promises'
import assert from 'node:assert/strict'
import sample from '../examples/project.json'
import sharp from 'sharp'
const port = 17953,
  server = createApp(port).listen(port, '127.0.0.1')
try {
  await once(server, 'listening')
  const base = 'http://127.0.0.1:' + port + '/api/render'
  const project = { ...sample, video: { ...sample.video, width: 1080, height: 1920 } }
  async function send(p: any) {
    const r = await fetch(base, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ project: p, options: { filename: 'Portrait', frame: 1281, folder: 'test' } }),
    })
    if (!r.ok) throw Error(await r.text())
    return r.json()
  }
  async function wait(job: any) {
    while (['running', 'canceling'].includes(job.status)) {
      await new Promise((r) => setTimeout(r, 700))
      job = await (await fetch(base + '/' + job.id)).json()
    }
    return job
  }
  const missing = structuredClone(project)
  missing.assets[0].ext = 'png'
  const failed = await wait(await send(missing))
  assert.equal(failed.status, 'failed')
  assert.match(failed.log.at(-1), /缺失/)
  const cancel = await send(project)
  await fetch(base + '/' + cancel.id, { method: 'DELETE' })
  assert.equal((await wait(cancel)).status, 'canceled')
  const job = await wait(await send(project))
  assert.equal(job.status, 'done', job.log.join(' '))
  const image = await fetch(base + '/' + job.id + '/download')
  assert.equal(image.status, 200)
  const data = Buffer.from(await image.arrayBuffer())
  await fs.writeFile('output/portrait.png', data)
  const info = await sharp(data).metadata()
  assert.deepEqual([info.width, info.height], [1080, 1920])
  console.log('素材缺失拒绝、取消、竖屏单帧、下载与尺寸校验通过')
} finally {
  server.close()
}
