import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { previewMedia } from '../electron/services/media'
const source = 'examples/media/chime.wav'
const get = (range?: string, method = 'GET') =>
  previewMedia(
    source,
    new Request('lk-media://local/api/media/test/chime.wav', {
      method,
      headers: range ? { Range: range } : {},
    }),
  )
test('预览音频按字节定位，支持尾部读取及越界拒绝', async () => {
  const buffer = await readFile(source)
  const r = await get('bytes=1024-3071')
  assert.equal(r.status, 206)
  assert.equal(r.headers.get('content-range'), 'bytes 1024-3071/' + buffer.length)
  assert.equal(r.headers.get('content-type'), 'audio/wav')
  assert.equal(r.headers.get('content-length'), '2048')
  assert.deepEqual(Buffer.from(await r.arrayBuffer()), buffer.subarray(1024, 3072))
  assert.deepEqual(Buffer.from(await (await get('bytes=-200')).arrayBuffer()), buffer.subarray(-200))
  assert.deepEqual(Buffer.from(await (await get('bytes=0-')).arrayBuffer()), buffer)
  for (const range of [
    'bytes=3-1',
    'bytes=-0',
    'bytes=-',
    'bytes=99999999999999-',
    'invalid',
    'bytes=1-2,3-4',
  ])
    assert.equal((await get(range)).status, 416)
})
test('媒体元数据与只读访问', async () => {
  const res = await get(undefined, 'HEAD')
  assert.equal(res.status, 200)
  assert.equal(res.body, null)
  assert.equal(res.headers.get('accept-ranges'), 'bytes')
  assert.equal((await get(undefined, 'POST')).status, 405)
})
