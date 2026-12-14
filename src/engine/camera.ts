import { clamp } from './candles'
import type { CameraPoint, Clip, LifeEvent } from '../model'
import type { TimelineMapping } from './index'

export const smooth = (v: number) => clamp(v) ** 2 * (3 - 2 * clamp(v))
export const neutral = (at = 0): CameraPoint => ({ at, x: 50, y: 50, scale: 1, rotation: 0 })
export const defaultKeys = (): CameraPoint[] => [
  neutral(),
  { at: 0.55, x: 38, y: 55, scale: 1.34, rotation: -1.2 },
  neutral(1),
]
export function easing(v: number, curve: Clip['curve']) {
  const t = clamp(v)
  switch (curve) {
    case '线性':
      return t
    case '渐快':
      return t ** 3
    case '渐慢':
      return 1 - (1 - t) ** 3
    default:
      return smooth(t)
  }
}
export function interpolateKeys(keys: CameraPoint[], at: number, curve: Clip['curve']): CameraPoint {
  if (!keys.length) return neutral(at)
  const i = keys.findIndex((k) => k.at >= at)
  if (i <= 0) return { ...(i === 0 ? keys[0] : keys[keys.length - 1]), at }
  const a = keys[i - 1],
    b = keys[i],
    f = easing((at - a.at) / (b.at - a.at), curve)
  const mix = (key: Exclude<keyof CameraPoint, 'at'>) => {
    if (curve !== '连续') return a[key] + (b[key] - a[key]) * f
    // Monotone Hermite tangents preserve velocity through intermediate keys without overshoot.
    const tangent = (j: number) => {
      const left = keys[j - 1],
        mid = keys[j],
        right = keys[j + 1]
      if (!left || !right) return 0
      const u = (mid[key] - left[key]) / (mid.at - left.at)
      const v = (right[key] - mid[key]) / (right.at - mid.at)
      return u * v > 0 ? (2 * u * v) / (u + v) : 0
    }
    const t = (at - a.at) / (b.at - a.at)
    return (
      a[key] +
      (b[key] - a[key]) * f +
      (b.at - a.at) * t * (1 - t) * ((1 - t) * tangent(i - 1) - t * tangent(i))
    )
  }
  return {
    at,
    x: mix('x'),
    y: mix('y'),
    scale: mix('scale'),
    rotation: mix('rotation'),
  }
}
export const still = { zoom: 1, dx: 0, dy: 0, roll: 0, history: 0, punch: 0, depth: 0 }
export type View = typeof still
// Absolute time keeps non-sequential rendering and scrubbing identical.
export function evaluateShot(mode: string, phase: number, seconds: number, cam?: Clip): View {
  const p = clamp(phase),
    curve = cam?.curve ?? '柔和'
  if (mode === '关键帧运镜' && cam) {
    const k = interpolateKeys(cam.pointsCamera, p, curve)
    return { ...still, zoom: k.scale, dx: (k.x - 50) / 50, dy: (k.y - 50) / 50, roll: k.rotation }
  }
  const envelope = (peak: number) => easing(p < peak ? p / peak : (1 - p) / (1 - peak), curve)
  const v = envelope(0.5),
    a = clamp((cam?.scale ?? 1.19) - 1, -0.25, 0.8)
  let depth = 0,
    zoom = 1,
    dx = 0,
    dy = 0,
    roll = 0,
    punch = 0,
    history = 0
  switch (mode) {
    case '推拉变焦':
      depth = clamp(a * 2, -0.5, 1) * envelope(0.62)
      zoom -= depth * 0.24
      break
    case '滑轨穿行':
      dx = Math.sin((easing(p, curve) * 2 - 1) * Math.PI)
      zoom += a * v
      depth = 0.42 * v
      roll = -0.85 * dx
      break
    case '摇臂升空':
      dy = -envelope(0.66)
      dx = 0.34 * Math.sin(Math.PI * p * 2) * v
      zoom -= a * v * 0.75
      depth = 0.58 * v
      history = v * 0.74
      break
    case '自动跟随':
    case '定格':
      if (cam) zoom += a * v
      break
    case '缓慢推镜':
      zoom += a * envelope(0.76)
      break
    case '快速推镜':
      zoom += a * envelope(0.22)
      break
    case '快速拉镜':
      zoom -= a * envelope(0.28)
      break
    case '局部放大':
      zoom += a * 1.75 * smooth(p * 4) * smooth((1 - p) * 4)
      break
    case '横向移镜':
      dx = Math.sin(2 * Math.PI * p) * v
      zoom += a * v
      break
    case '升降俯瞰':
      dy = Math.sin(2 * Math.PI * p) * v
      zoom -= a * 0.72 * v
      break
    case '弧线环绕':
      dx = v * Math.cos(p * Math.PI)
      dy = v * Math.sin(p * Math.PI) * 0.7
      roll = 2.3 * v * Math.sin(p * 2 * Math.PI)
      zoom += a * v
      break
    case '全景回顾':
      zoom += a * v
      history = smooth(p * 4) * smooth((1 - p) * 4)
      break
    case '旋转':
      roll = 2 * v
      zoom += a * v
      break
    case '急坠回弹': {
      const d = Math.max(0, p - 0.46)
      punch = smooth((p - 0.34) / 0.12) * Math.exp(-d * 6) * smooth((1 - p) * 6)
      zoom += a * envelope(0.43)
      dy = punch * Math.cos(d * 22)
      dx = 0.6 * punch * Math.sin(d * 59)
      roll = -2.4 * punch * Math.cos(d * 19)
      break
    }
    case '镜头震动':
      zoom += a * v
      dx = 0.32 * v * Math.sin(seconds * 37)
      dy = 0.38 * v * Math.sin(seconds * 47)
      roll = 0.72 * v * Math.sin(seconds * 29)
      break
  }
  return {
    zoom: clamp(zoom, 0.75, 1.8),
    dx: clamp(dx + (((cam?.x ?? 50) - 50) / 50) * v, -1, 1),
    dy: clamp(dy + (((cam?.y ?? 50) - 50) / 50) * v, -1, 1),
    roll: clamp(roll + (cam?.rotation ?? 0) * v, -6, 6),
    history,
    punch,
    depth,
  }
}
export function resolveShot(
  m: TimelineMapping,
  t: number,
  reduced: boolean,
  cam?: Clip,
  event?: LifeEvent,
  shake = false,
) {
  const now = m.at(t)
  const focus = cam ?? (event?.camera !== '自动跟随' ? event : undefined)
  const mode =
    cam?.mode ??
    (focus && 'camera' in focus ? focus.camera : undefined) ??
    (['暴跌', '断崖式下跌'].includes(now.s.trend) ? '急坠回弹' : '自动跟随')
  const id = focus?.id ?? now.s.id
  const elapsed = t - m.starts[id]
  const phase = clamp(elapsed / (focus?.duration ?? m.durations[id]))
  const view = reduced ? { ...still } : evaluateShot(mode, phase, elapsed, cam)
  if (shake && !reduced) {
    view.dx = clamp(view.dx + 0.28 * Math.sin(t * 39), -1, 1)
    view.dy = clamp(view.dy + 0.34 * Math.sin(t * 51), -1, 1)
  }
  return { view, at: mode === '定格' && focus ? m.at(m.starts[id]) : now }
}
