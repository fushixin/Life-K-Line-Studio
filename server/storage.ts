import { Router } from 'express'
import fs from 'node:fs/promises'
import path from 'node:path'
import { pipeline } from 'node:stream/promises'
import { createWriteStream } from 'node:fs'
import { file, parseProject, references, type Project } from '../src/model'
export const home = path.resolve('.studio')
export const safe = (key: string) => {
  if (!/^[A-Za-z0-9_-]{1,100}$/.test(key)) throw Error('无效路径')
  return key
}
export const dir = (key: string) => path.join(home, 'projects', safe(key))
export const source = (key: string) =>
  key === 'sample' ? path.resolve('examples/media') : path.join(dir(key), 'media')
const mediaName = (name: string) => {
  if (!/^[A-Za-z0-9_-]+\.(jpg|png|jpeg|webp|mp4|webm|mp3|wav|m4a|aac)$/.test(name)) throw Error('素材名无效')
  return name
}
export async function verify(p: Project) {
  references(p)
  for (const a of p.assets)
    if (!(await fs.stat(path.join(source(p.id), file(a))).catch(() => null))?.size)
      throw Error('素材文件缺失 ' + a.name)
}
export async function save(p: Project, from?: string) {
  if (p.id === 'sample') throw Error('示例需要另存')
  await fs.mkdir(source(p.id), { recursive: true })
  if (from && from !== p.id)
    for (const a of p.assets)
      await fs.copyFile(path.join(source(from), file(a)), path.join(source(p.id), file(a)), 1).catch((e) => {
        if (e.code !== 'EEXIST') throw e
      })
  await verify(p)
  const target = path.join(dir(p.id), 'project.json'),
    tmp = target + '.' + crypto.randomUUID()
  await fs.writeFile(tmp, JSON.stringify(p, null, 2))
  await fs.rename(tmp, target)
}
export const load = async (id: string) =>
  parseProject(JSON.parse(await fs.readFile(path.join(dir(id), 'project.json'), 'utf8')))
export function storage() {
  const r = Router()
  r.get('/projects', async (_, res) => {
    const list = await Promise.all(
      (await fs.readdir(path.join(home, 'projects')).catch(() => [])).map(async (id) => {
        try {
          const p = await load(id)
          return {
            id,
            name: p.name,
            cover: fileOrEmpty(p),
            modified: (await fs.stat(path.join(dir(id), 'project.json'))).mtimeMs,
          }
        } catch {
          return null
        }
      }),
    )
    res.json(list.filter(Boolean))
  })
  r.get('/projects/:id', async (req, res) => {
    res.json(await load(req.params.id))
  })
  r.post('/projects', async (req, res) => {
    await save(parseProject(req.body.project), req.body.from)
    res.json(true)
  })
  r.delete('/projects/:id', async (req, res) => {
    const trash = path.join(home, 'trash')
    await fs.mkdir(trash, { recursive: true })
    await fs.rename(dir(req.params.id), path.join(trash, crypto.randomUUID()))
    res.json(true)
  })
  r.put('/media/:id/:name', async (req, res) => {
    const { id, name } = req.params
    if (id === 'sample') throw Error('示例只读')
    await fs.mkdir(source(id), { recursive: true })
    const dest = path.join(source(id), mediaName(name)),
      tmp = dest + '.' + crypto.randomUUID()
    await pipeline(req, createWriteStream(tmp))
    await fs.rename(tmp, dest)
    res.json(true)
  })
  r.get('/media/:id/:name', async (req, res) => {
    const { id, name } = req.params,
      original = path.join(source(id), mediaName(name))
    res.set('X-Content-Type-Options', 'nosniff')
    if (req.query.thumb === '1' && /\.(jpe?g|webp|png)$/.test(name)) {
      const cache = path.join(dir(id), 'thumbs'),
        dest = path.join(cache, name + '.jpg')
      const info = await fs.stat(original)
      if ((await fs.stat(dest).catch(() => null))?.mtimeMs! >= info.mtimeMs) {
        res.sendFile(dest, { dotfiles: 'allow' })
        return
      }
      const sharp = (await import('sharp')).default
      await fs.mkdir(cache, { recursive: true })
      const data = await sharp(original)
        .rotate()
        .resize(320, 192, { fit: 'inside', withoutEnlargement: true })
        .jpeg()
        .toBuffer()
      await fs.writeFile(dest, data)
      res.type('jpg').send(data)
      return
    }
    res.sendFile(original, { dotfiles: 'allow' })
  })
  return r
}
function fileOrEmpty(p: Project) {
  const a = p.assets.find((i) => i.id === p.settings.backdrop) ?? p.assets.find((i) => i.type === '图片')
  return a ? file(a) : ''
}
