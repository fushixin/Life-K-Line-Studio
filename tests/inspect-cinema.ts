import { execFileSync } from 'node:child_process'
import { strict as assert } from 'node:assert'
import fs from 'node:fs/promises'
import { plan } from '../src/engine'
import { parseProject } from '../src/model'
import { storySample } from '../src/stories'
import sample from '../examples/project.json'

const life = parseProject(sample)
const kinds = ['人生', '友情', '亲情', '事业', '情绪'] as const
const selected = process.argv.slice(2)
const hz = 8000
function decode(file: string) {
  const data = execFileSync(
    'runtime/hardware/ffmpeg.exe',
    ['-v', 'error', '-xerror', '-i', file, '-vn', '-ac', '1', '-ar', String(hz), '-f', 'f32le', 'pipe:1'],
    { windowsHide: true, maxBuffer: 4 * 1024 * 1024 },
  )
  return new Float32Array(data.buffer, data.byteOffset, data.byteLength / 4)
}
const chime = decode('examples/media/chime.wav').slice(0, hz * 0.45)
for (const kind of kinds) {
  if (selected.length && !selected.includes(kind)) continue
  const p = kind === '人生' ? life : storySample(kind, life.assets)
  const m = plan(p)
  const base = 'output/' + kind + '故事-1080p60'
  const video = base + '.mp4'
  const streams = JSON.parse(
    execFileSync('runtime/bin/ffprobe.exe', ['-v', 'error', '-show_streams', '-of', 'json', video], {
      windowsHide: true,
    }).toString(),
  ).streams
  const v = streams.find((s: { codec_type: string }) => s.codec_type === 'video')
  const a = streams.find((s: { codec_type: string }) => s.codec_type === 'audio')
  assert.deepEqual(
    [v.width, v.height, v.avg_frame_rate, +v.nb_frames, v.codec_name, a.codec_name],
    [1920, 1080, '60/1', 2700, 'h264', 'aac'],
  )
  assert.ok(+v.duration === 45 && Math.abs(+a.duration - 45) < 0.06)
  const wave = decode(video)
  const levels = Array.from({ length: 45 }, (_, i) =>
    Math.sqrt(wave.subarray(i * hz, (i + 1) * hz).reduce((sum, x) => sum + x * x, 0) / hz),
  )
  assert.ok(
    levels.every((rms) => rms > 0.0001),
    '检测到静音段',
  )
  const sync = p.events
    .filter((e) => e.sound === 'chime')
    .map((e) => {
      const time = m.starts[e.id]
      let peak = -Infinity,
        offset = 0
      for (let i = Math.round((time - 0.2) * hz); i < Math.round((time + 0.2) * hz); i++) {
        let sum = 0
        for (let j = 0; j < chime.length; j++) sum += wave[i + j] * chime[j]
        if (sum > peak) {
          peak = sum
          offset = i
        }
      }
      const driftMs = Math.round((offset / hz - Math.ceil(time * 60) / 60) * 1000)
      assert.ok(peak > 20 && Math.abs(driftMs) < 60, e.title + ' 音画偏差 ' + driftMs + 'ms')
      return { event: e.title, driftMs }
    })
  const times =
    kind === '人生'
      ? [1.6, 5.7, 8.6, 14.9, 20, 24, 28.4, 30.9, 34, 37, 38.5, 43]
      : [1.6, 4.6, 7, 10.7, 13, 17.5, 19, 24, 26.5, 32, 37, 43]
  const pick = times.map((t) => 'eq(n,' + Math.round(t * 60) + ')').join('+')
  // Decode through the last frame, even though the contact sheet samples only twelve.
  execFileSync(
    'runtime/hardware/ffmpeg.exe',
    [
      '-v',
      'error',
      '-xerror',
      '-y',
      '-threads',
      '2',
      '-i',
      video,
      '-an',
      '-vf',
      `select='${pick}',scale=480:270,tile=3x4`,
      '-q:v',
      '2',
      '-update',
      '1',
      base + '.jpg',
    ],
    { windowsHide: true },
  )
  const result = {
    kind,
    video,
    duration: +v.duration,
    frames: +v.nb_frames,
    fps: v.avg_frame_rate,
    audioDuration: +a.duration,
    sampleRate: +a.sample_rate,
    minRms: Math.min(...levels),
    sync,
    times,
  }
  await fs.writeFile(base + '.json', JSON.stringify(result, null, 2))
  console.log(result)
}
