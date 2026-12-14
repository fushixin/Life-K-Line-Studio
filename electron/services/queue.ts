import { utilityProcess, Notification, shell } from 'electron'
import path from 'node:path'
import fs from 'node:fs/promises'
import { file, uid, type Project } from '../../src/model'
import { plan } from '../../src/engine'
import { options, type Job, type Config, type Snapshot } from '../ipc/types'
import { Library, log, work, root, key, headlessTest } from './library'
export class Queue {
  items = new Map<string, Snapshot>()
  active?: Electron.UtilityProcess
  running?: Job
  constructor(private lib: Library) {
    for (const j of lib.history())
      if (!j.ended) {
        j.ended = Date.now()
        j.status = 'failed'
        j.log.push('上次运行中断，请重新导出')
        lib.put('render', j.id, j)
      }
  }
  list() {
    return [...this.items.values()]
      .map((v) => v.job)
      .reverse()
      .concat(this.lib.history().filter((j) => !this.items.has(j.id)))
  }
  async enqueue(raw: Project, cfg: Config) {
    const p = this.lib.current(raw),
      config = options.parse(cfg)
    if (config.quick) {
      const scale = Math.min(1, 640 / Math.max(p.video.width, p.video.height))
      p.video.width = Math.max(240, 2 * Math.round((p.video.width * scale) / 2))
      p.video.height = Math.max(240, 2 * Math.round((p.video.height * scale) / 2))
      p.video.fps = 24
    }
    const m = plan(p),
      id = uid(),
      still = config.frame !== undefined
    if (still && config.frame! >= m.frames) throw Error('超出时间轴')
    for (const a of p.assets) await fs.access(work(p.id, file(a)))
    const job: Job = {
      id,
      name: p.name,
      cover: (await this.lib.cover(p)).toDataURL(),
      size: p.video.width + ' × ' + p.video.height,
      fps: p.video.fps,
      frames: still ? 1 : m.frames,
      codec: still ? 'PNG' : 'H.264 + AAC',
      status: 'queued',
      progress: 0,
      done: 0,
      started: 0,
      ended: 0,
      log: ['等待渲染'],
      path: path.join(
        this.lib.folders.exports,
        config.filename + '-' + id.slice(0, 8) + (still ? '.png' : '.mp4'),
      ),
    }
    this.items.set(id, {
      p,
      job,
      config,
      root,
      media: work(p.id),
      temp: path.join(this.lib.folders.temporary, 'lk-' + id),
      prefs: this.lib.settings,
    })
    this.lib.put('render', id, job)
    this.next()
    return job
  }
  next() {
    if (this.running) return
    const s = [...this.items.values()].find((v) => v.job.status === 'queued')
    if (!s) return
    const j = s.job
    this.running = j
    j.status = 'running'
    j.started = Date.now()
    try {
      const child = (this.active = utilityProcess.fork(path.join(__dirname, 'worker.cjs'), [], {
        serviceName: 'Life K-Line Renderer',
        stdio: 'pipe',
        cwd: work(s.p.id),
        env: { ...process.env, CHROME_LOG_FILE: path.join(s.temp, 'chrome.log'), TMP: s.temp, TEMP: s.temp },
      }))
      child.stderr?.on('data', (v) => log(String(v)))
      child.stdout?.on('data', (v) => log(String(v)))
      child.on('message', (msg: { line?: string; done?: number; progress?: number; success?: boolean }) => {
        if (msg.line) {
          j.log.push(msg.line)
          log(msg.line)
        }
        if (msg.progress !== undefined) {
          j.progress = msg.progress
          j.done = msg.done || 0
        }
        if (msg.success) j.status = 'done'
      })
      child.once('exit', (code) => this.finish(s, code))
      child.postMessage(s)
    } catch (e) {
      j.log.push(String(e))
      this.finish(s, 1)
    }
  }
  finish(s: Snapshot, code: number) {
    const j = s.job
    if (j.status !== 'done') {
      j.status = j.status === 'canceling' ? 'canceled' : 'failed'
      j.log.push(j.status === 'failed' ? '进程退出 ' + code : '已取消')
    } else {
      j.progress = 1
      j.done = j.frames
      if (!headlessTest && Notification.isSupported())
        new Notification({ title: '导出完成', body: j.name, silent: true }).show()
    }
    j.ended = Date.now()
    this.lib.put('render', j.id, j)
    void fs.rm(s.temp, { recursive: true, force: true, maxRetries: 3 }).catch((e) => log(String(e)))
    this.active = undefined
    this.running = undefined
    this.next()
  }
  async task(id: string, action: string) {
    key.parse(id)
    const s = this.items.get(id),
      j = s?.job || this.lib.get<Job>('render', id)
    if (!j) throw Error('找不到任务')
    if (action === 'cancel') {
      if (j.status === 'queued') {
        j.status = 'canceled'
        j.ended = Date.now()
        this.lib.put('render', id, j)
      } else if (j.status === 'running' && this.running === j) {
        j.status = 'canceling'
        this.active?.postMessage('cancel')
      }
    } else if (action === 'retry') {
      if (!s || !j.ended) throw Error('请重新打开项目导出')
      await this.enqueue(s.p, s.config)
    } else if (j.status === 'done' && /\.(png|mp4)$/i.test(j.path)) {
      await fs.access(j.path)
      if (action === 'show') shell.showItemInFolder(j.path)
      else if (action === 'play') {
        const err = await shell.openPath(j.path)
        if (err) throw Error(err)
      }
    }
  }
}
