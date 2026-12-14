import { loveSample } from '../src/stories'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import { plan } from '../src/engine'
import { parseProject } from '../src/model'
import sample from '../examples/project.json'
const bin = process.env.FFMPEG_DIR
  ? process.env.FFMPEG_DIR + '/ffmpeg'
  : process.platform === 'win32'
    ? 'runtime/hardware/ffmpeg.exe'
    : 'ffmpeg'
const story = process.argv.includes('--story')
const desktop = process.argv.includes('--desktop'),
  full = desktop || process.argv.includes('--full'),
  fps = story || full ? 60 : 24
const hz = 8000
function decode(file: string, start: number, duration: number) {
  const buffer = execFileSync(
    bin,
    [
      '-v',
      'error',
      '-ss',
      String(start),
      '-i',
      file,
      '-t',
      String(duration),
      '-ac',
      '1',
      '-ar',
      String(hz),
      '-f',
      'f32le',
      'pipe:1',
    ],
    { windowsHide: true },
  )
  return new Float32Array(buffer.buffer, buffer.byteOffset, buffer.byteLength / 4)
}
const reference = decode('examples/media/chime.wav', 0, 0.45)
const p = story ? loveSample(parseProject(sample).assets) : parseProject(sample)
const m = plan(p)
if (story) {
  const rms = (at: number) => {
    const wave = decode('output/Love-Story-1080p60.mp4', at, 1)
    assert.ok(wave.length > 7000)
    return Math.sqrt(wave.reduce((sum, x) => sum + x * x, 0) / wave.length)
  }
  const musicEnd = m.starts[p.segments[10].id],
    before = rms(musicEnd - 2),
    after = rms(musicEnd + 1)
  console.log({ musicEnd, before, after })
  assert.ok(before > 0.001 && after < 0.0001)
}
const results = p.events
  .filter((e) => e.sound)
  .map((e) => {
    const at = m.starts[e.id],
      wave = decode(
        story
          ? 'output/Love-Story-1080p60.mp4'
          : desktop
            ? 'output/Desktop-Full.mp4'
            : full
              ? 'output/Life-K-Line-1080p60.mp4'
              : 'output/test.mp4',
        at - 0.2,
        1,
      )
    let peak = -1,
      winner = 0
    for (let i = 0; i < 0.4 * hz; i++) {
      let score = 0
      for (let j = 0; j < reference.length; j++) score += reference[j] * wave[j + i]
      if (score > peak) {
        peak = score
        winner = i
      }
    }
    const audio = at - 0.2 + winner / hz,
      visual = Math.ceil(at * fps) / fps
    const driftMs = Math.round((audio - visual) * 1000)
    return { event: e.title, at, audio, visual, driftMs, correlation: peak }
  })
console.table(results)
fs.writeFileSync(
  story
    ? 'output/sync-love.json'
    : desktop
      ? 'output/sync-desktop.json'
      : full
        ? 'output/sync-hd.json'
        : 'output/sync.json',
  JSON.stringify(results, null, 2),
)
assert.ok(results.length > 0)
assert.ok(results.every((r) => r.correlation > 20 && Math.abs(r.driftMs) < 60))
