import { plan } from './engine'
import { neutral } from './engine/camera'
import { clip, uid, type Project } from './model'

type Cue = [
  camera: string,
  scale: number,
  effect: string,
  color: string,
  count: number,
  x?: number,
  y?: number,
]
const scripts = {
  人生: [
    ['摇臂升空', 1.19, '体积光束', '#ffcc81', 18, 82, 9],
    ['滑轨穿行', 1.23, '林间流萤', '#fff6ac', 65],
    ['关键帧运镜', 1.32, '镜头光晕', '#f5bc78', 22, 74, 32],
    ['急坠回弹', 1.3, '斜雨', '#92b8ee', 116],
    ['推拉变焦', 1.33, '流星雨', '#a1c8ff', 12],
    ['弧线环绕', 1.3, '体积光束', '#ffbc66', 22, 74, 14],
  ],
  友情: [
    ['滑轨穿行', 1.21, '林间流萤', '#b0ffbf', 84],
    ['弧线环绕', 1.23, '暖光散景', '#ffe59c', 38],
    ['摇臂升空', 1.32, '体积光束', '#ffdf95', 18, 83, 12],
    ['推拉变焦', 1.42, '流星雨', '#8fdcff', 18],
    ['关键帧运镜', 1.29, '林间流萤', '#c6ffac', 92],
  ],
  亲情: [
    ['缓慢推镜', 1.24, '胶片漏光', '#ff9649', 0, 6, 38],
    ['关键帧运镜', 1.23, '飘落花瓣', '#ffbf9d', 34],
    ['推拉变焦', 1.22, '暖光散景', '#ffb973', 44],
    ['滑轨穿行', 1.15, '暖光散景', '#ffce8a', 57],
    ['摇臂升空', 1.18, '体积光束', '#ffe3a5', 17, 78, 8],
  ],
  事业: [
    ['滑轨穿行', 1.25, '镜头光晕', '#6dcfff', 20, 76, 32],
    ['摇臂升空', 1.26, '体积光束', '#ffcb71', 18, 85, 9],
    ['急坠回弹', 1.39, '冲击碎光', '#85e9ff', 110, 66, 48],
    ['推拉变焦', 1.48, '流星雨', '#7ebfff', 19],
    ['关键帧运镜', 1.39, '体积光束', '#ffc362', 23, 76, 12],
  ],
  情绪: [
    ['摇臂升空', 1.16, '流星雨', '#a4c8ff', 10],
    ['推拉变焦', 1.35, '斜雨', '#9baed7', 83],
    ['关键帧运镜', 1.2, '斜雨', '#829ccc', 141],
    ['滑轨穿行', 1.16, '林间流萤', '#9bdfff', 48],
    ['缓慢推镜', 1.33, '体积光束', '#ffe0a8', 19, 72, 10],
  ],
} satisfies Record<string, Cue[]>

// Only pre-direct the bundled projects. Free creation and user timelines remain untouched.
export function directSample(p: Project) {
  const kind = p.settings.story
  if (kind === '爱情' || kind === '自定义') return
  p.intro.template = '银幕序章'
  if (kind === '人生') {
    p.intro.text = '从山的这一边，走到海的那一边。'
    p.clips = p.clips.filter((c) => c.kind !== '镜头' && c.kind !== '特效')
  } else {
    // Give the central memory a full frame and keep its dialogue on the photograph.
    const memory = p.events[kind === '亲情' ? 3 : 2]
    const caption = p.clips.find((c) => c.kind === '字幕' && c.bind === memory.id)
    if (memory.images.length && caption) {
      memory.display = '全屏电影'
      memory.subtitle = caption.text
      memory.duration = 3.8
      memory.fadeIn = 0.65
      memory.fadeOut = 0.85
      memory.animationIn = '电影推镜'
      p.clips = p.clips.filter((c) => c !== caption)
    }
    for (const event of p.events) {
      event.camera = '自动跟随'
      event.effect = ''
    }
  }
  const m = plan(p)
  const cues: Cue[] = scripts[kind]
  for (const [i, [mode, scale, effect, color, count, x = 65, y = 35]] of cues.entries()) {
    const s = p.segments[i]
    const base = { start: 0, bind: s.id, duration: m.durations[s.id] }
    const keyframed = mode === '关键帧运镜'
    p.clips.push(
      clip.parse({
        ...base,
        id: uid(),
        name: s.name + ' · ' + mode,
        kind: '镜头',
        mode,
        scale,
        curve: keyframed ? '连续' : '柔和',
        pointsCamera: keyframed
          ? [
              neutral(),
              { at: 0.28, x: 33, y: 58, scale: 1.12, rotation: -0.85 },
              { at: 0.63, x: 61, y: 43, scale, rotation: 0.65 },
              neutral(1),
            ]
          : [],
      }),
      clip.parse({
        ...base,
        id: uid(),
        name: s.name + ' · ' + effect,
        kind: '特效',
        mode: effect,
        color,
        count,
        x,
        y,
        seed: 381 + i * 17,
        fadeIn: 0.8,
        fadeOut: 0.85,
        opacity: effect === '胶片漏光' ? 0.54 : 0.8,
      }),
    )
  }
  p.clips.push(
    clip.parse({
      id: uid(),
      name: '片头 · 序光',
      kind: '特效',
      mode: kind === '情绪' ? '流星雨' : '林间流萤',
      color: cues[0][3],
      start: 0,
      duration: p.intro.duration,
      count: kind === '情绪' ? 12 : 65,
      opacity: 0.9,
      fadeOut: 0.7,
    }),
  )
}
