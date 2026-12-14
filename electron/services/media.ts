import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import path from 'node:path'
import { Readable } from 'node:stream'

const types: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.aac': 'audio/aac',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4',
}
/** The caller has already checked both the open workspace and the asset name. */
export async function previewMedia(filename: string, req: Request) {
  if (!['GET', 'HEAD'].includes(req.method)) return new Response(null, { status: 405 })
  const file = await stat(filename).catch(() => undefined)
  if (!file?.isFile()) return new Response(null, { status: 404 })
  const { size } = file
  const headers = new Headers({
    'Access-Control-Allow-Origin': '*',
    'Accept-Ranges': 'bytes',
    'Content-Type': types[path.extname(filename).toLowerCase()] ?? 'application/octet-stream',
  })
  const range = req.headers.get('range')
  let start = 0,
    end = size - 1
  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/i.exec(range.trim())
    if (match) {
      start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]))
      if (match[1] && match[2]) end = Math.min(end, Number(match[2]))
    }
    if (!match || start > end || !Number.isSafeInteger(start)) {
      headers.set('Content-Range', 'bytes */' + size)
      return new Response(null, { status: 416, headers })
    }
    headers.set('Content-Range', 'bytes ' + start + '-' + end + '/' + size)
  }
  headers.set('Content-Length', String(end - start + 1))
  const body =
    req.method === 'HEAD' || !size
      ? null
      : (Readable.toWeb(createReadStream(filename, { start, end })) as ReadableStream<Uint8Array>)
  return new Response(body, { status: range ? 206 : 200, headers })
}
