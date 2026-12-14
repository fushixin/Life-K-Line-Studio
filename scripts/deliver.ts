import fs from 'node:fs/promises'
import { createWriteStream, createReadStream } from 'node:fs'
import { pipeline } from 'node:stream/promises'
import path from 'node:path'
import { ZipFile } from 'yazl'
import { createHash } from 'node:crypto'
import { storyKinds } from '../src/model'
import { sampleFile } from '../src/stories'
const zip = new ZipFile()
const source = 'delivery/LifeKLineStudio-Source.zip'
const output = pipeline(zip.outputStream, createWriteStream(source))
for (const root of ['electron', 'src', 'examples', 'scripts', 'resources', 'tests', 'server']) {
  for (const item of await fs.readdir(root, { recursive: true, withFileTypes: true })) {
    if (!item.isFile()) continue
    const name = path.join(item.parentPath, item.name)
    zip.addFile(name, path.relative('.', name).split(path.sep).join('/'))
  }
}
for (const name of [
  'package.json',
  'package-lock.json',
  'tsconfig.json',
  'vite.config.ts',
  'electron.vite.config.ts',
  'electron-builder.yml',
  'index.html',
  '.gitignore',
  '.prettierrc',
  'README.md',
  'TESTING.md',
  'STATUS.md',
  'THIRD_PARTY.md',
])
  zip.addFile(name, name)
zip.end()
await output
const files = [
  source,
  'delivery/LifeKLineStudio-Setup-x64.exe',
  'delivery/LifeKLineStudio-Portable-x64.exe',
  'delivery/win-unpacked/LifeKLineStudio.exe',
  ...storyKinds.map((kind) => 'examples/' + sampleFile(kind)),
  ...['人生', '友情', '亲情', '事业', '情绪'].map((kind) => 'output/' + kind + '故事-1080p60.mp4'),
  'output/Love-Story-1080p60.mp4',
  'output/Desktop-Full.mp4',
  'output/Portable-HD.mp4',
  'output/Desktop-HD.mp4',
]
const lines = []
for (const name of files) {
  const hash = createHash('sha256')
  for await (const b of createReadStream(name)) hash.update(b)
  lines.push(hash.digest('hex') + '  ' + name)
}
await fs.writeFile('delivery/SHA256SUMS.txt', lines.join('\n') + '\n')
