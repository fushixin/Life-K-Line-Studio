import { bundle } from '@remotion/bundler'
import { renderMedia, renderStill, selectComposition, makeCancelSignal } from '@remotion/renderer'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import path from 'node:path'
import fs from 'node:fs/promises'
import { Router } from 'express'
import { z } from 'zod'
import { parseProject } from '../src/model'
import { plan } from '../src/engine'
import { home, verify } from './storage'
const exec = promisify(execFile)
export const bin = (name: string) =>
  process.env.FFMPEG_DIR
    ? path.join(process.env.FFMPEG_DIR, name)
    : process.platform === 'win32'
      ? path.resolve('runtime/bin',name+'.exe')
      : name
const options = z.object({
  filename: z.string().regex(/^[\p{L}\p{N} _-]{1,80}$/u),
  folder: z
    .string()
    .regex(/^[\p{L}\p{N} _-]{1,60}$/u)
    .default('video'),
  quick: z.boolean().default(false),
  frame: z.number().int().nonnegative().optional(),
  bitrate: z.number().int().min(0).max(200).default(0),
  audioBitrate: z.number().int().min(64).max(320).default(192),
  crf: z.number().int().min(10).max(35).default(18),
})
type Job = {
  id: string
  status: string
  log: string[]
  done: number
  frames: number
  progress: number
  path: string
  cancel: () => void
}
const jobs = new Map<string, Job>()
let bundleUrl: Promise<string> | undefined
async function browserTask<T>(job: Job, fn: () => Promise<T>) {
  try {
    return await fn()
  } catch (e) {
    if (job.status !== 'running' || !String(e).includes('trying to connect to the browser')) throw e
    job.log.push('无界面浏览器启动超时，自动重试一次')
    return fn()
  }
}
export async function probe(file: string) {
  const r = await exec(
    bin('ffprobe'),
    ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', file],
    { windowsHide: true },
  )
  return JSON.parse(r.stdout)
}
export function launch(raw: unknown, config: unknown, base: string) {
  if ([...jobs.values()].some((j) => j.status === 'running')) throw Error('已有任务正在渲染')
  const p = parseProject(raw),
    cfg = options.parse(config),
    id = crypto.randomUUID(),
    still = cfg.frame !== undefined
  if (cfg.quick && !still) {
    const scale = Math.min(1, 640 / Math.max(p.video.width, p.video.height))
    p.video.width = 2 * Math.round((p.video.width * scale) / 2)
    p.video.height = 2 * Math.round((p.video.height * scale) / 2)
    p.video.fps = 24
  }
  const m = plan(p),
    signal = makeCancelSignal()
  const job: Job = {
    id,
    status: 'running',
    log: ['正在检查项目与素材'],
    done: 0,
    progress: 0,
    frames: still ? 1 : m.frames,
    path: '',
    cancel() {
      if (job.status === 'running') {
        job.status = 'canceling'
        signal.cancel()
      }
    },
  }
  jobs.set(id, job)
  const guard = () => {
    if (job.status !== 'running') throw Error('任务已取消')
  }
  async function render() {
    const folder = path.join(home, 'exports', cfg.folder),
      temp = path.join(home, id + '.mp4')
    const target = path.join(folder, cfg.filename + '-' + id.slice(0, 8) + (still ? '.png' : '.mp4'))
    try {
      await verify(p)
      await fs.mkdir(folder, { recursive: true })
      if (!still) await exec(bin('ffmpeg'), ['-version'], { windowsHide: true })
      guard()
      job.log.push('打包共享场景')
      bundleUrl ??= bundle({ entryPoint: path.resolve('src/video/entry.tsx'), enableCaching: true }).catch(
        (e) => {
          bundleUrl = undefined
          throw e
        },
      )
      const serveUrl = await bundleUrl,
        inputProps = { p, base }
      guard()
      job.log.push('检查字体与合成参数')
      const composition = await browserTask(job, () =>
        selectComposition({ serveUrl, id: 'Life', inputProps, timeoutInMilliseconds: 90000 }),
      )
      const common = {
        serveUrl,
        inputProps,
        composition,
        timeoutInMilliseconds: 90000,
        cancelSignal: signal.cancelSignal,
      }
      guard()
      job.log.push(
        '渲染 ' + composition.width + ' × ' + composition.height + ' · ' + composition.fps + ' FPS',
      )
      if (still)
        await browserTask(job, () =>
          renderStill({ ...common, frame: cfg.frame, imageFormat: 'png', output: target }),
        )
      else {
        await browserTask(job, () =>
          renderMedia({
            ...common,
            codec: 'h264',
            audioCodec: 'aac',
            audioBitrate: (cfg.audioBitrate + 'k') as `${number}k`,
            ...(cfg.bitrate ? { videoBitrate: (cfg.bitrate + 'M') as `${number}M` } : { crf: cfg.crf }),
            enforceAudioTrack: true,
            outputLocation: temp,
            concurrency: 3,
            onProgress: (e) => {
              job.done = e.renderedFrames
              job.progress = e.progress * 0.96
            },
          }),
        )
        guard()
        job.log.push('FFmpeg 封装 MP4，校验音视频流')
        await exec(
          bin('ffmpeg'),
          ['-v', 'error', '-nostdin', '-i', temp, '-c', 'copy', '-movflags', '+faststart', target],
          { windowsHide: true },
        )
        const { streams } = await probe(target)
        if (
          !streams.some((i: any) => i.codec_name === 'h264' && Number(i.nb_frames) === m.frames) ||
          !streams.some((i: any) => i.codec_name === 'aac')
        )
          throw Error('音视频流或总帧数未通过校验')
      }
      guard()
      job.path = target
      job.progress = 1
      job.done = job.frames
      job.status = 'done'
      job.log.push('导出完成')
    } catch (e) {
      job.status = job.status === 'canceling' ? 'canceled' : 'failed'
      job.log.push(String(e))
      await fs.unlink(target).catch(() => {})
    } finally {
      await fs.unlink(temp).catch(() => {})
    }
  }
  void render()
  return job
}
export function renders(base: string) {
  const r = Router()
  r.post('/render', (req, res) => {
    res.json(launch(req.body.project, req.body.options, base))
  })
  r.get('/render/:id', (req, res) => {
    const job = jobs.get(req.params.id)
    if (!job) throw Error('未找到任务')
    res.json(job)
  })
  r.delete('/render/:id', (req, res) => {
    jobs.get(req.params.id)?.cancel()
    res.json(true)
  })
  r.get('/render/:id/download', (req, res) => {
    const job = jobs.get(req.params.id)
    if (job?.status !== 'done') throw Error('文件不可用')
    res.download(job.path, path.basename(job.path), { dotfiles: 'allow' })
  })
  return r
}
