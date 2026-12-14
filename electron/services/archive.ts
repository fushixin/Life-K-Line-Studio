import fs from 'node:fs/promises'
import { createWriteStream } from 'node:fs'
import path from 'node:path'
import { pipeline } from 'node:stream/promises'
import { Transform } from 'node:stream'
import { crc32 } from 'node:zlib'
import { openPromise } from 'yauzl'
import { ZipFile } from 'yazl'
import { parseProject, references, file, type Project, type MediaAsset, uid } from '../../src/model'
const folders = { 图片: 'images', 视频: 'videos', 音乐: 'music', 音效: 'sounds' }
const assetPath = (a: MediaAsset) => 'assets/' + folders[a.type] + '/' + file(a)
const limit = 8 * 1024 ** 3
export const validFile =
  /^(?!con\.|prn\.|aux\.|nul\.|com\d\.|lpt\d\.)[A-Za-z0-9_-]{1,100}\.(png|jpg|jpeg|webp|mp4|webm|mp3|m4a|aac|wav)$/i
export async function atomic(target: string, write: (name: string) => Promise<void>) {
  const temp = path.join(path.dirname(target), '.' + uid() + '.tmp')
  try {
    await write(temp)
    const handle = await fs.open(temp, 'r+')
    try {
      await handle.sync()
    } finally {
      await handle.close()
    }
    await fs.rename(temp, target)
  } finally {
    await fs.unlink(temp).catch(() => {})
  }
}
export async function pack(target: string, p: Project, workspace: string, cover: Buffer) {
  references(p)
  const json = Buffer.from(JSON.stringify(p))
  if (json.length > 16 * 1024 ** 2 || p.assets.length > 4000) throw Error('项目配置或素材数量超限')
  let total = json.length + cover.length + 2048
  for (const a of p.assets) {
    if (!validFile.test(file(a))) throw Error('素材文件名无效')
    const stat = await fs.stat(path.join(workspace, file(a)))
    if (!stat.isFile() || !stat.size || (total += stat.size) > limit) throw Error('素材无效或项目超过 8 GiB')
  }
  await atomic(target, async (temp) => {
    const zip = new ZipFile()
    const output = createWriteStream(temp, { flags: 'wx' })
    zip.on('error', (e) => output.destroy(e))
    const done = pipeline(zip.outputStream, output)
    zip.addBuffer(
      Buffer.from(JSON.stringify({ format: 'LifeKLineStudio', version: 1, saved: Date.now() })),
      'manifest.json',
    )
    zip.addBuffer(json, 'project.json')
    zip.addBuffer(cover, 'thumbnail.png', { compress: false })
    for (const k of [...Object.values(folders), 'fonts']) zip.addEmptyDirectory('assets/' + k + '/')
    for (const a of p.assets) zip.addFile(path.join(workspace, file(a)), assetPath(a), { compress: false })
    zip.end()
    await done
  })
}
// Only write to a fresh directory. Entry names never supply destination directories.
export async function unpack(source: string, workspace: string) {
  const zip = await openPromise(source, { lazyEntries: true, strictFileNames: true, autoClose: false })
  let size = 0
  const names = new Set<string>()
  const legacy = path.extname(source).toLowerCase() === '.zip'
  let created = false
  try {
    if (zip.entryCount > 4020) throw Error('条目过多')
    await fs.mkdir(workspace)
    created = true
    for await (const entry of zip.eachEntry()) {
      const n = entry.fileName
      const media = n.match(/^(?:assets\/(?:images|videos|music|sounds)|media)\/([^/]+)$/)?.[1]
      const meta = ['project.json', 'manifest.json', 'thumbnail.png'].includes(n)
      const folder = /^assets\/(?:images|videos|music|sounds|fonts)\/$/.test(n)
      if (
        !(meta || folder || (media && validFile.test(media))) ||
        names.has(n.toLowerCase()) ||
        entry.isEncrypted() ||
        ((entry.externalFileAttributes >>> 16) & 0xf000) === 0xa000 ||
        ![0, 8].includes(entry.compressionMethod)
      )
        throw Error('拒绝异常 ZIP 条目 ' + n)
      names.add(n.toLowerCase())
      if (
        (size += entry.uncompressedSize) > limit ||
        entry.uncompressedSize > Math.max(1024 ** 2, entry.compressedSize * 500) ||
        (meta && entry.uncompressedSize > 16 * 1024 ** 2)
      )
        throw Error('异常解压大小')
      if (folder) {
        if (entry.uncompressedSize) throw Error('非法目录')
        continue
      }
      let read = 0,
        sum = 0
      const verify = new Transform({
        transform(data, _, cb) {
          read += data.length
          if (read > entry.uncompressedSize) return cb(Error('解压溢出'))
          sum = crc32(data, sum)
          cb(null, data)
        },
      })
      const output = path.join(workspace, media || n)
      await pipeline(
        await zip.openReadStreamPromise(entry),
        verify,
        createWriteStream(output, { flags: 'wx' }),
      )
      if (!read || read !== entry.uncompressedSize || sum !== entry.crc32) throw Error('CRC 校验失败 ' + n)
    }
    const read = async (n: string) => JSON.parse(await fs.readFile(path.join(workspace, n), 'utf8'))
    if (!legacy || names.has('manifest.json')) {
      const m = await read('manifest.json')
      if (m.format !== 'LifeKLineStudio' || m.version !== 1) throw Error('不支持的项目版本')
    }
    const p = parseProject(await read('project.json'))
    references(p)
    for (const a of p.assets) {
      if (!names.has(assetPath(a).toLowerCase()) && !(legacy && names.has('media/' + file(a).toLowerCase())))
        throw Error('缺少素材 ' + a.name)
      await fs.access(path.join(workspace, file(a)))
    }
    p.id = path.basename(workspace)
    return p
  } catch (e) {
    if (created) await fs.rm(workspace, { recursive: true, force: true })
    throw e
  } finally {
    zip.close()
  }
}
