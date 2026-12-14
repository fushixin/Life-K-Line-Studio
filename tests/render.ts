import { createApp } from '../server/index'
import { probe } from '../server/render'
import { once } from 'node:events'
import fs from 'node:fs/promises'
import assert from 'node:assert/strict'
import sample from '../examples/project.json'
const full = process.argv.includes('--full')
const port = 17951,
  server = createApp(port).listen(port, '127.0.0.1')
try {
  await once(server, 'listening')
  const base = 'http://127.0.0.1:' + port + '/api/render'
  const res = await fetch(base, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      project: sample,
      options: { filename: 'Life-K-Line', quick: !full, folder: 'test' },
    }),
  })
  if (!res.ok) throw Error(await res.text())
  let job = await res.json()
  while (job.status === 'running') {
    await new Promise((r) => setTimeout(r, 3000))
    job = await (await fetch(base + '/' + job.id)).json()
    console.log(job.log.at(-1), job.done)
  }
  assert.equal(job.status, 'done')
  const info = await probe(job.path)
  const [video, audio] = ['video', 'audio'].map((k) => info.streams.find((i: any) => i.codec_type === k))
  assert.equal(video.codec_name, 'h264')
  assert.equal(audio.codec_name, 'aac')
  assert.ok(Math.abs(video.duration - audio.duration) < 0.06)
  assert.equal(+video.nb_frames, full ? 2700 : 1080)
  assert.equal(+video.width, full ? 1920 : 640)
  await fs.mkdir('output', { recursive: true })
  await fs.copyFile(job.path, full ? 'output/Life-K-Line-1080p60.mp4' : 'output/test.mp4')
  await fs.writeFile(full ? 'output/probe-hd.json' : 'output/probe.json', JSON.stringify(info, null, 2))
  console.log('验证成功', video.duration, audio.duration)
} finally {
  server.close()
}
