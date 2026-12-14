import { sampleFile, storySample } from '../src/stories'
import { bundle } from '@remotion/bundler'
import { ensureBrowser } from '@remotion/renderer'
import { execFileSync } from 'node:child_process'
import path from 'node:path'
import fs from 'node:fs/promises'
import sharp from 'sharp'
import { parseProject, storyKinds } from '../src/model'
import { pack } from '../electron/services/archive'
const icons = 'resources/icons/'
const svg = await fs.readFile(icons + 'mark.svg')
const entries: Buffer[] = [],
  payload: Buffer[] = []
const sizes = [16, 24, 32, 48, 64, 128, 256]
let offset = 6 + 16 * sizes.length
for (const size of [...sizes, 512, 1024]) {
  const png = await sharp(svg, { density: 384 }).resize(size).png().toBuffer()
  await fs.writeFile(icons + size + '.png', png)
  if (size > 256) continue
  const e = Buffer.alloc(16)
  e[0] = e[1] = size % 256
  e.writeUInt16LE(1, 4)
  e.writeUInt16LE(32, 6)
  e.writeUInt32LE(png.length, 8)
  e.writeUInt32LE(offset, 12)
  offset += png.length
  entries.push(e)
  payload.push(png)
}
await fs.writeFile(
  icons + 'icon.ico',
  Buffer.concat([Buffer.from([0, 0, 1, 0, entries.length, 0]), ...entries, ...payload]),
)
const demo = parseProject(JSON.parse(await fs.readFile('examples/project.json', 'utf8')))
for (const kind of storyKinds) {
  const p = kind === '人生' ? demo : storySample(kind, demo.assets)
  const cover = await sharp('examples/media/' + p.settings.backdrop + '.jpg')
    .resize(480, 270)
    .png()
    .toBuffer()
  await pack('examples/' + sampleFile(kind), p, 'examples/media', cover)
}
const browser = await ensureBrowser({})
if (!('path' in browser)) throw Error('浏览器准备失败')
const root = 'runtime'
await fs.mkdir(root, { recursive: true })
const bin = 'node_modules/@remotion/compositor-win32-x64-msvc'
const hw = 'node_modules/@seydx/node-av-ffmpeg-win32-x64'
await Promise.all(
  [
    [path.dirname(browser.path), 'browser'],
    [bin, 'bin'],
    [hw, 'hardware'],
  ].map(([from, to]) => fs.cp(from, root + '/' + to, { recursive: true })),
)
for (const name of await fs.readdir(bin))
  if (name === 'remotion.exe' || name === 'ffprobe.exe' || name.endsWith('.dll'))
    await fs.copyFile(bin + '/' + name, root + '/hardware/' + name)
for (const name of [
  'bin/ffmpeg.exe',
  'bin/ffprobe.exe',
  'hardware/ffmpeg.exe',
  'browser/chrome-headless-shell.exe',
])
  await fs.access(root + '/' + name)
const lock = JSON.parse(await fs.readFile('package-lock.json', 'utf8'))
let notices = await fs.readFile('THIRD_PARTY.md', 'utf8')
const texts = new Set<string>()
for (const [folder, details] of Object.entries<any>(lock.packages)) {
  if (!folder) continue
  const manifest = folder.split('node_modules/').at(-1)
  notices += '\n' + manifest + '@' + details.version + ' · ' + (details.license || '见上游条款') + '\n'
  const file = (await fs.readdir(folder).catch(() => [] as string[])).find((x) =>
    /^li[cs]en[cs]e(\.md|\.txt)?$/i.test(x),
  )
  if (file) {
    const license = await fs.readFile(path.join(folder, file), 'utf8').catch(() => '')
    if (!texts.has(license)) {
      texts.add(license)
      notices += license + '\n'
    }
  }
}
for (const name of ['bin', 'hardware'])
  notices +=
    '\n' + execFileSync(root + '/' + name + '/ffmpeg.exe', ['-version'], { windowsHide: true }).toString()
await fs.writeFile(root + '/THIRD_PARTY.txt', notices)
await bundle({
  entryPoint: path.resolve('src/video/entry.tsx'),
  outDir: path.resolve(root, 'scene'),
  enableCaching: true,
})
console.log('Ready:', browser.path)
