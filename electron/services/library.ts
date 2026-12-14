import { DatabaseSync } from 'node:sqlite'
import { mkdirSync, existsSync } from 'node:fs'
import fs from 'node:fs/promises'
import path from 'node:path'
import { app, nativeImage, dialog } from 'electron'
import { z } from 'zod'
import { atomic, pack, unpack, validFile } from './archive'
import { parseProject, references, uid, file, type Project } from '../../src/model'
import { check } from '../../src/engine'
import { prefs, type Summary, type Index, type Folders, type Job } from '../ipc/types'
import sample from '../../examples/project.json'

export const root = app.isPackaged ? path.join(process.resourcesPath, 'runtime') : path.resolve('runtime')
export const headlessTest = !!process.env.PORTABLE_EXECUTABLE_DIR && process.env.LK_TEST_HEADLESS === '1'
export const resource = (...pieces: string[]) => path.join(root, ...pieces)
export const data = (...pieces: string[]) => path.join(app.getPath('userData'), ...pieces)
export const key = z.string().uuid()
export const work = (id: string, ...tail: string[]) => data('workspaces', key.parse(id), ...tail)
export const log = (s: string) =>
  void fs.appendFile(data('logs', 'studio.log'), new Date().toISOString() + ' ' + s + '\n').catch(() => {})
export const cleanName = (s: string) =>
  s
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, '_')
    .slice(0, 90)
    .trim() || 'Life'
export class Library {
  db: DatabaseSync
  folders: Folders
  settings = prefs.parse({})
  paths = new Map<string, string>()
  pending = ''
  constructor() {
    for (const dir of [
      'database',
      'workspaces',
      'cache',
      'thumbnails',
      'render-temp',
      'autosave',
      'templates',
      'logs',
      'backups',
    ])
      mkdirSync(data(dir), { recursive: true })
    this.db = new DatabaseSync(data('database', 'app.db'))
    this.db.exec(
      'PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS records(kind TEXT, id TEXT, value TEXT NOT NULL, changed INTEGER, PRIMARY KEY(kind,id))',
    )
    this.settings = prefs.parse(this.get('app', 'settings') || {})
    this.folders = this.get<Folders>('app', 'folders') || {
      projects: app.getPath('documents'),
      exports: app.getPath('videos'),
      cache: data('cache'),
      temporary: data('render-temp'),
    }
  }
  put(kind: string, id: string, val: unknown) {
    this.db
      .prepare('INSERT OR REPLACE INTO records VALUES(?,?,?,?)')
      .run(kind, id, JSON.stringify(val), Date.now())
  }
  drop(kind: string, id: string) {
    this.db.prepare('DELETE FROM records WHERE kind=? AND id=?').run(kind, id)
  }
  get<T>(kind: string, id: string): T | undefined {
    const r = this.db.prepare('SELECT value FROM records WHERE kind=? AND id=?').get(kind, id)
    return r ? JSON.parse(String(r.value)) : undefined
  }
  all<T = Summary>(kind: string): T[] {
    return this.db
      .prepare('SELECT value FROM records WHERE kind=? ORDER BY changed DESC LIMIT 100')
      .all(kind)
      .map((r) => JSON.parse(String(r.value)))
  }
  index(): Index {
    return {
      prefs: this.settings,
      folders: this.folders,
      version: app.getVersion(),
      recent: this.all('recent'),
      templates: this.all('template'),
      drafts: this.all('draft'),
    }
  }
  history() {
    return this.all<Job>('render')
  }
  async cover(p: Project) {
    const a = p.assets.find((a) => a.type === '图片')
    let image = a ? nativeImage.createFromPath(work(p.id, file(a))) : null
    if (!image || image.isEmpty()) image = nativeImage.createFromPath(resource('icons', '256.png'))
    return image.resize({ width: 240, quality: 'good' })
  }
  async create(raw: Project, source: string) {
    const p = source === 'sample' ? parseProject(raw) : this.verify(raw)
    if (source === 'sample') {
      const bundled = new Set(parseProject(sample).assets.map(file))
      if (p.assets.some((a) => !bundled.has(file(a)))) throw Error('项目含未知示例素材')
      references(p)
    }
    const old = p.id
    p.id = uid()
    await fs.mkdir(work(p.id))
    if (source === 'empty' && p.assets.length) throw Error('新项目含未知资源')
    for (const a of p.assets) {
      const name = file(a)
      await fs.copyFile(
        source === 'sample'
          ? app.isPackaged
            ? resource('sample', name)
            : path.resolve('examples/media', name)
          : work(old, name),
        work(p.id, name),
      )
    }
    this.paths.set(p.id, '')
    return { p, saved: false }
  }
  verify(raw: unknown) {
    const p = parseProject(raw)
    key.parse(p.id)
    if (p.assets.some((a) => !validFile.test(file(a)))) throw Error('无效素材')
    references(p)
    return p
  }
  current(raw: unknown) {
    const p = this.verify(raw)
    if (!this.paths.has(p.id)) throw Error('工作区未打开')
    return p
  }
  async open(mode: string, id?: string) {
    let target = '',
      source = ''
    if (mode === 'file') {
      const r = await dialog.showOpenDialog({
        defaultPath: this.folders.projects,
        properties: ['openFile'],
        filters: [{ name: '人生 K 线项目', extensions: ['lkproj', 'zip'] }],
      })
      if (r.canceled) return null
      source = r.filePaths[0]
    } else if (mode === 'pending') {
      source = this.pending
      this.pending = ''
      if (!source) return null
    } else {
      const row = this.get<Summary>(mode === 'backup' ? 'recent' : mode, key.parse(id))
      if (!row) throw Error('找不到项目记录')
      if (mode === 'draft') {
        const p = this.verify(JSON.parse(await fs.readFile(data('autosave', row.id + '.json'), 'utf8')))
        if (p.id !== row.id) throw Error('草稿编号不匹配')
        this.paths.set(p.id, row.path)
        return { p, saved: false }
      }
      source = mode === 'backup' ? data('backups', row.id + '.lkproj') : row.path
    }
    if (!/\.(lkproj|zip)$/i.test(source)) throw Error('项目类型错误')
    if (!['backup', 'template'].includes(mode) && /\.lkproj$/i.test(source)) target = source
    const p = await unpack(source, work(uid()))
    this.paths.set(p.id, target)
    if (target) await this.record('recent', p, target, (await fs.stat(target)).mtimeMs)
    return { p, saved: !!target }
  }
  async record(kind: string, p: Project, target: string, modified = Date.now(), id = p.id) {
    if (kind === 'recent') id = this.all('recent').find((s) => s.path === target)?.id || id
    const summary: Summary = {
      id,
      name: p.name,
      path: target,
      modified,
      size: p.video.width + ' × ' + p.video.height,
      duration: check(p).map?.duration || 0,
      cover: (await this.cover(p)).toDataURL(),
      backup: existsSync(data('backups', id + '.lkproj')),
    }
    this.put(kind, id, summary)
  }
  async save(raw: Project, mode: string) {
    const p = this.current(raw)
    let target = this.paths.get(p.id) || ''
    if (mode === 'draft') {
      await atomic(data('autosave', p.id + '.json'), (n) => fs.writeFile(n, JSON.stringify(p)))
      await this.record('draft', p, target)
      return true
    }
    if (mode === 'template') {
      const id = uid()
      target = data('templates', id + '.lkproj')
      await pack(target, p, work(p.id), (await this.cover(p)).toPNG())
      await this.record('template', p, target, Date.now(), id)
      return true
    }
    if (!target || mode === 'as') {
      const r = await dialog.showSaveDialog({
        defaultPath: path.join(this.folders.projects, cleanName(p.name) + '.lkproj'),
        filters: [{ name: '人生 K 线项目', extensions: ['lkproj'] }],
      })
      if (!r.filePath) return false
      target = r.filePath
    }
    if (!/\.lkproj$/i.test(target)) throw Error('项目必须以 .lkproj 结尾')
    const id = this.all('recent').find((s) => s.path === target)?.id || uid()
    if (existsSync(target)) await atomic(data('backups', id + '.lkproj'), (n) => fs.copyFile(target, n))
    await pack(target, p, work(p.id), (await this.cover(p)).toPNG())
    this.paths.set(p.id, target)
    await this.record('recent', p, target, Date.now(), id)
    this.drop('draft', p.id)
    await fs.unlink(data('autosave', p.id + '.json')).catch(() => {})
    return true
  }
}
