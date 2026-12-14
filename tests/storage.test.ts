import { test } from 'node:test'
import assert from 'node:assert/strict'
import { blank, parseProject, asset } from '../src/model'
import { save, load, dir } from '../server/storage'
import fs from 'node:fs/promises'
test('本地项目保存、恢复与版本检查', async () => {
  const p = blank('自动化测试')
  try {
    await save(p)
    assert.deepEqual(await load(p.id), p)
    assert.throws(() => parseProject({ ...p, version: 2 }))
    assert.equal(parseProject({ ...p, version: 0 }).version, 1)
    p.assets.push(asset.parse({ id: 'missing', name: 'lost', type: '图片', ext: 'jpg' }))
    await assert.rejects(save(p), /缺失/)
    assert.equal((await load(p.id)).assets.length, 0)
  } finally {
    await fs.rm(dir(p.id), { recursive: true, force: true })
  }
})
