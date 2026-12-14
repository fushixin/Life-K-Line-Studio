import { asset, file, uid, type MediaAsset } from '../model'
import { state, update, select } from '../store'
import { upload } from '../storage'
import { message } from 'antd'
export async function analyze(f: File) {
  const ctx = new AudioContext()
  try {
    const audio = await ctx.decodeAudioData(await f.arrayBuffer()),
      data = audio.getChannelData(0),
      wave: number[] = [],
      beats: number[] = []
    const step = Math.max(1, Math.floor(audio.sampleRate * 0.05))
    let avg = 0
    for (let i = 0; i < data.length; i += step) {
      let sum = 0
      for (let j = i; j < Math.min(i + step, data.length); j += 4) sum += data[j] ** 2
      const v = Math.sqrt((sum * 4) / step),
        t = i / audio.sampleRate
      if (v > avg * 1.48 && v > 0.025 && t - (beats.at(-1) ?? -1) > 0.23) beats.push(+t.toFixed(3))
      avg = avg * 0.85 + v * 0.15
      wave.push(Math.min(1, v * 3))
    }
    return { wave, beats, length: audio.duration }
  } finally {
    await ctx.close()
  }
}
export async function importMedia(files: FileList | File[], sound = false, replace?: MediaAsset) {
  const id = state().p.id
  for (const f of Array.from(files)) {
    const ext = f.name.split('.').pop()?.toLowerCase() || '',
      type = ['webp', 'png', 'jpg', 'jpeg'].includes(ext)
        ? '图片'
        : ['mp4', 'webm'].includes(ext)
          ? '视频'
          : sound
            ? '音效'
            : '音乐'
    if (replace && replace.type !== type) throw Error('请选择同类素材')
    if (f.size > 512 * 1024 ** 2) throw Error('单个文件超过 512 MiB')
    const a = asset.parse({ id: uid(), ext, type, name: f.name })
    if (type === '音乐' || type === '音效')
      try {
        Object.assign(a, await analyze(f))
      } catch {
        message.warning('解码失败，请检查音频格式')
      }
    if (type === '图片') {
      const bmp = await createImageBitmap(f)
      bmp.close()
    }
    await upload(id, file(a), f)
    if (id !== state().p.id) return
    update((p) => {
      if (!replace) p.assets.push(a)
      else {
        p.assets = p.assets.map((i) => (i.id === replace.id ? a : i))
        for (const c of p.clips) if (c.asset === replace.id) c.asset = a.id
        if (p.settings.backdrop === replace.id) p.settings.backdrop = a.id
        for (const e of p.events) {
          if (e.styles[replace.id]) {
            e.styles[a.id] = e.styles[replace.id]
            delete e.styles[replace.id]
          }
          e.images = e.images.map((i) => (i === replace.id ? a.id : i))
          for (const k of ['video', 'music', 'sound'] as const) if (e[k] === replace.id) e[k] = a.id
        }
      }
    })
    select(a.id)
  }
}
export const src = (a: MediaAsset) => 'lk-media://local/api/media/' + state().p.id + '/' + file(a)
export const accept = '.jpg,.jpeg,.png,.webp,.mp4,.webm,.mp3,.wav,.aac,.m4a'
