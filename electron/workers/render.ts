import { makeCancelSignal, selectComposition, renderMedia, renderStill } from '@remotion/renderer'
import { createReadStream } from 'node:fs'
import fs from 'node:fs/promises'
import path from 'node:path'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { availableParallelism } from 'node:os'
import { randomUUID } from 'node:crypto'
import type { Snapshot } from '../ipc/types'
import { file } from '../../src/model'
const port = process.parentPort
const send = (msg: object) => port.postMessage(msg)
const info = (line: string) => send({ line })
const cancel = makeCancelSignal(),
  controller = new AbortController()
const guard = () => controller.signal.throwIfAborted()
const execute = promisify(execFile)
const exec = (exe: string, args: string[], timeout = 0) =>
  execute(exe, args, { windowsHide: true, signal: controller.signal, timeout })
let started = false
port.on('message', ({ data }) => {
  if (data === 'cancel') {
    controller.abort()
    cancel.cancel()
    return
  }
  if (started) return
  started = true
  void run(data)
    .then(
      () => {
        send({ success: true })
        process.exitCode = 0
      },
      (e) => {
        info(String(e?.stack || e))
        process.exitCode = 1
      },
    )
    .finally(() => setTimeout(() => process.exit(process.exitCode || 0), 100))
})
async function run({ job, p, media, root, prefs, config, temp }: Snapshot) {
  const token = '/' + randomUUID()
  const allowed = new Map(p.assets.map((a) => [token + '/api/media/' + p.id + '/' + file(a), file(a)]))
  const server = createServer((req, res) => {
    const name = allowed.get(req.url || '')
    if (!name || !['GET', 'HEAD'].includes(req.method || '')) {
      res.writeHead(404)
      res.end()
      return
    }
    const target = path.join(media, name)
    void fs
      .stat(target)
      .then(({ size }) => {
        const r = req.headers.range?.match(/^bytes=(\d+)-(\d*)$/)
        const start = r ? +r[1] : 0,
          end = r?.[2] ? Math.min(size - 1, +r[2]) : size - 1
        if (start > end) {
          res.writeHead(416)
          res.end()
          return
        }
        const types: Record<string, string> = {
          jpg: 'image/jpeg',
          jpeg: 'image/jpeg',
          png: 'image/png',
          webp: 'image/webp',
          mp4: 'video/mp4',
          webm: 'video/webm',
          aac: 'audio/aac',
          wav: 'audio/wav',
          mp3: 'audio/mpeg',
          m4a: 'audio/mp4',
        }
        res.writeHead(r ? 206 : 200, {
          'Access-Control-Allow-Origin': '*',
          'Accept-Ranges': 'bytes',
          'Content-Type': types[name.split('.').pop()!],
          'Content-Length': end - start + 1,
          ...(r ? { 'Content-Range': 'bytes ' + start + '-' + end + '/' + size } : {}),
        })
        if (req.method === 'HEAD') return res.end()
        const stream = createReadStream(target, { start, end })
        res.on('close', () => stream.destroy())
        stream.on('error', () => res.destroy()).pipe(res)
      })
      .catch(() => {
        res.writeHead(404)
        res.end()
      })
  })
  const bin = path.join(root, 'bin'),
    browserExecutable = path.join(root, 'browser', 'chrome-headless-shell.exe')
  const partial = job.path + '.tmp-' + job.id + path.extname(job.path)
  await fs.mkdir(temp, { recursive: true })
  await fs.mkdir(path.dirname(job.path), { recursive: true })
  await fs.access(browserExecutable)
  try {
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
    const addr = server.address()
    if (!addr || typeof addr === 'string') throw Error('本机媒体通道不可用')
    const inputProps = { p, base: 'http://127.0.0.1:' + addr.port + token }
    const shared = {
      inputProps,
      serveUrl: path.join(root, 'scene'),
      browserExecutable,
      binariesDirectory: bin,
      timeoutInMilliseconds: 90000,
    }
    guard()
    info('加载本地场景与字体')
    const select = () => selectComposition({ ...shared, id: 'Life' })
    const composition = await select().catch((e) => {
      guard()
      if (!String(e).includes('trying to connect to the browser')) throw e
      info('浏览器冷启动超时，重试一次')
      return select()
    })
    guard()
    const common = { ...shared, composition, cancelSignal: cancel.cancelSignal }
    if (config.frame !== undefined)
      await renderStill({ ...common, output: partial, frame: config.frame, imageFormat: 'png' })
    else {
      const concurrency = Math.max(
        1,
        Math.min(prefs.threads, Math.floor((availableParallelism() * prefs.cpu) / 100)),
      )
      const budget = { 节省: 128, 标准: 512, 充足: 1024 }[prefs.memory] * 1024 ** 2
      let encoder = ''
      const hardware = path.join(root, 'hardware')
      if (prefs.hardware)
        for (const candidate of ['h264_nvenc', 'h264_qsv', 'h264_amf']) {
          try {
            await exec(
              path.join(hardware, 'ffmpeg.exe'),
              [
                '-v',
                'error',
                '-f',
                'lavfi',
                '-i',
                'color=s=1280x720',
                '-frames:v',
                '1',
                '-c:v',
                candidate,
                '-f',
                'null',
                '-',
              ],
              12000,
            )
            encoder = candidate
            break
          } catch {
            guard()
            info(candidate + ' 不可用')
          }
        }
      async function encode() {
        info((encoder || 'CPU · libx264') + ' · 并发 ' + concurrency)
        await renderMedia({
          ...common,
          binariesDirectory: encoder ? hardware : bin,
          outputLocation: partial,
          codec: 'h264',
          audioCodec: 'aac',
          audioBitrate: `${config.audioBitrate}k`,
          ...(config.bitrate || encoder
            ? { videoBitrate: `${config.bitrate || 16}M` as const }
            : { crf: config.crf }),
          enforceAudioTrack: true,
          concurrency,
          offthreadVideoCacheSizeInBytes: budget,
          mediaCacheSizeInBytes: budget,
          overwrite: true,
          ffmpegOverride: ({ args }) => {
            if (!args.includes('libx264')) return args
            if (!encoder) return args
            info('FFmpeg 编码器 ' + encoder)
            return args
              .filter((a, i) => a !== '-preset' && args[i - 1] !== '-preset')
              .map((a) => (a === 'libx264' ? encoder : a))
          },
          onProgress: ({ progress, renderedFrames }) =>
            send({ progress: progress * 0.99, done: renderedFrames }),
        })
      }
      try {
        await encode()
      } catch (e) {
        guard()
        if (!encoder) throw e
        info('硬件编码失败，切换 CPU ' + String(e))
        encoder = ''
        await encode()
      }
      guard()
      const { stdout } = await exec(path.join(bin, 'ffprobe.exe'), [
        '-v',
        'error',
        '-show_streams',
        '-of',
        'json',
        partial,
      ])
      const streams: { codec_name: string; nb_frames: string }[] = JSON.parse(stdout).streams
      if (
        !streams.some((a) => a.codec_name === 'aac') ||
        !streams.some((a) => a.codec_name === 'h264' && Number(a.nb_frames) === job.frames)
      )
        throw Error('成品流或总帧数不匹配')
    }
    guard()
    await fs.rename(partial, job.path)
    info('导出完成')
  } finally {
    server.close()
    server.closeAllConnections()
    await fs.unlink(partial).catch(() => {})
  }
}
