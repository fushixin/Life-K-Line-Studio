import fs from 'node:fs/promises'
import { zipSync, strToU8, unzipSync } from 'fflate'
import { parseProject, file } from '../src/model'
import { plan } from '../src/engine'
import sample from './project.json'
const p = parseProject(sample)
plan(p)
const files: Record<string, Uint8Array> = { 'project.json': strToU8(JSON.stringify(p, null, 2)) }
for (const a of p.assets) {
  const name = 'media/' + file(a)
  files[name] = await fs.readFile('examples/' + name)
}
const data = zipSync(files, { level: 3 })
const test = unzipSync(data)
for (const name in files) if (!Buffer.from(files[name]).equals(test[name])) throw Error('校验失败 ' + name)
await fs.mkdir('output', { recursive: true })
await fs.writeFile('output/example.zip', data)
console.log('便携示例包逐字节校验通过，包含', p.assets.length, '个素材')
