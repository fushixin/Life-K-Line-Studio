import { getPath7za } from 'app-builder-lib/out/toolsets/7zip'
import path from 'node:path'
import fs from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import { crc32 } from 'node:zlib'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
const root = process.argv.includes('--isolated')
  ? await fs.mkdtemp(path.resolve('.verification/bgm-setup-'))
  : path.resolve('.verification/安装 复测-1.3')
await fs.mkdir(root, { recursive: true })
const buf = await fs.readFile('delivery/LifeKLineStudio-Setup-x64.exe')
const magic = Buffer.from('377abcaf271c', 'hex')
let ok = false
for (let i = buf.indexOf(magic); i !== -1; i = buf.indexOf(magic, i + 1)) {
  if (crc32(buf.subarray(i + 12, i + 32)) !== buf.readUInt32LE(i + 8)) continue
  const end = i + 32 + Number(buf.readBigUInt64LE(i + 12)) + Number(buf.readBigUInt64LE(i + 20))
  if (end - i < 100000000 || end > buf.length) continue
  const name = path.join(root, 'payload.7z')
  await fs.writeFile(name, buf.subarray(i, end))
  console.log(
    execFileSync(await getPath7za(), ['x', '-y', name, '-o' + root], { windowsHide: true })
      .toString()
      .slice(-220),
  )
  ok = true
  break
}
assert.ok(ok, '找不到内嵌 7z 载荷')
const digest = async (s: string) =>
  createHash('sha256')
    .update(await fs.readFile(s))
    .digest('hex')
const files = await fs.readdir('delivery/win-unpacked', { recursive: true, withFileTypes: true })
let count = 0
for (const item of files) {
  if (!item.isFile() || item.name.endsWith('.log')) continue
  const name = path.join(item.parentPath, item.name)
  const relative = path.relative('delivery/win-unpacked', name)
  assert.equal(await digest(name), await digest(path.join(root, relative)), relative)
  count++
}
console.log('NSIS payload verified', count, 'files')
assert.equal(
  await digest(path.join(root, 'resources/runtime/sample/bgm.m4a')),
  await digest('examples/media/bgm.m4a'),
)
