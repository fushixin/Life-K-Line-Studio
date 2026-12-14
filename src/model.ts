import { z } from 'zod'
export const storyKinds = ['人生', '爱情', '友情', '亲情', '事业', '情绪', '自定义'] as const
export type StoryKind = (typeof storyKinds)[number]
export const trends = [
  '单边上涨',
  '震荡上涨',
  '缓慢上涨',
  '快速拉升',
  '暴涨',
  '单边下跌',
  '震荡下跌',
  '缓慢阴跌',
  '断崖式下跌',
  '暴跌',
  '窄幅横盘',
  '宽幅横盘',
  '高位震荡',
  '低位筑底',
  '冲高回落',
  '探底回升',
  'V 型反转',
  '趋势突破',
  '自定义走势',
] as const
export const moods = [
  '成长',
  '平静',
  '热血',
  '高光',
  '浪漫',
  '迷茫',
  '悲伤',
  '压抑',
  '崩溃',
  '沉淀',
  '释怀',
  '重启',
  '重生',
] as const
export const themes = [
  '暗黑金融终端',
  '电影级人生回忆',
  '高燃人生逆袭',
  '至暗时刻与重启',
  '地球 Online',
] as const
export const modes = [
  '悬浮回忆',
  '全屏电影',
  '照片墙',
  '记忆碎片',
  '胶片回忆',
  '背景融合',
  '时间档案',
] as const
export const effects = [
  '体积光束',
  '林间流萤',
  '流星雨',
  '胶片漏光',
  '镜头光晕',
  '暖光散景',
  '斜雨',
  '飘落花瓣',
  '冲击碎光',
  '环境粒子',
  '能量粒子',
  '粒子爆发',
  '光线扫描',
  '波纹扩散',
  '屏幕震动',
  '电影颗粒',
  '暗角',
  '黑场转场',
  '光束穿透',
  '故障艺术',
  '金融数据流',
  '局部辉光',
] as const
export const tracks = ['走势', '事件', '图片', '视频', '字幕', '镜头', '特效', '音乐', '音效'] as const
export const captions = [
  '普通字幕',
  '电影字幕',
  '金融终端',
  '打字机',
  '大标题',
  '情绪化',
  '数字滚动',
  '日期',
  '人生档案',
] as const
export const cameras = [
  '自动跟随',
  '推拉变焦',
  '滑轨穿行',
  '摇臂升空',
  '横向移镜',
  '弧线环绕',
  '升降俯瞰',
  '急坠回弹',
  '关键帧运镜',
  '缓慢推镜',
  '快速推镜',
  '快速拉镜',
  '局部放大',
  '镜头震动',
  '旋转',
  '全景回顾',
  '定格',
] as const
export const categories = [
  '出生',
  '成长',
  '学业',
  '毕业',
  '工作',
  '事业',
  '财富',
  '感情',
  '相遇',
  '离别',
  '旅行',
  '家庭',
  '成就',
  '挫折',
  '人生转折',
  '新生活',
  '自定义',
]
export const indicators = [
  'MA5',
  'MA10',
  'MA20',
  'MA60',
  '模拟成交量',
  '趋势线',
  '压力线',
  '支撑线',
  '阶段高低点',
  '历史最高',
  '累计涨跌',
  '最大回撤',
]
export const filters = ['原图', '黑白', '暖色', '冷色', '胶片', '怀旧'] as const
export const entrances = ['淡入', '滑入', '放大', '缩放淡入', '电影推镜', '碎片拼合', '胶片展开', '光线扫描']
export const exits = ['淡出', '缩小', '滑出', '碎片飞散', '粒子消散', '胶片燃烧', '胶片收回', '档案归档']
const num = z.number().finite(),
  positive = num.positive(),
  time = num.nonnegative(),
  seconds = positive.max(3600),
  str = z.string().max(4000),
  id = z.string().regex(/^[a-zA-Z0-9_-]{1,100}$/),
  date = z.string().date(),
  color = z.string().regex(/^#[0-9a-f]{6}$/i),
  unit = num.min(0).max(1)
const anim = {
  animationIn: str.default('缩放淡入'),
  animationOut: str.default('淡出'),
  fadeIn: time.default(0.35),
  fadeOut: time.default(0.35),
}
const candle = z.object({
  open: time,
  close: time,
  high: time,
  low: time,
  volume: time,
  locked: z.boolean().default(false),
})
export const segment = z.object({
  id,
  name: str,
  start: date,
  end: date,
  description: str.default(''),
  trend: z.enum(trends).default('震荡上涨'),
  mode: z.enum(['涨跌幅', '结束指数']).default('涨跌幅'),
  change: num.min(-100).default(20),
  target: time.default(100),
  volatility: time.max(100).default(6),
  frequency: positive.default(3),
  drawdown: unit.nullable().default(null),
  bounce: time.default(10),
  density: positive.max(50).default(1),
  duration: seconds.default(6),
  speed: positive.default(1),
  seed: num.int().default(1024),
  emotion: z.enum(moods).default('成长'),
  effect: str.default(''),
  tint: color.optional(),
  points: z.array(num).default([]),
  overrides: z.record(candle).default({}),
})
export const photoStyle = z.object({
  caption: str.default(''),
  filter: z.enum(filters).default('原图'),
  rotation: num.default(0),
  scale: positive.default(1),
  cropX: num.default(50),
  cropY: num.default(50),
  opacity: unit.default(1),
  fit: z.enum(['cover', 'contain']).default('cover'),
  seconds: seconds.optional(),
})
export const event = z.object({
  id,
  date,
  title: str,
  subtitle: str.default(''),
  description: str.default(''),
  category: str.default('成长'),
  sentiment: str.default('中性事件'),
  importance: z.enum(['普通', '重要', '重大']).default('普通'),
  images: z.array(id).default([]),
  styles: z.record(photoStyle).default({}),
  video: id.optional(),
  music: id.optional(),
  sound: id.optional(),
  display: z.enum(modes).default('悬浮回忆'),
  duration: seconds.default(2),
  pause: z.boolean().default(false),
  affects: z.boolean().default(false),
  impact: num.min(-100).default(0),
  camera: z.enum(cameras).exclude(['关键帧运镜']).default('自动跟随'),
  effect: str.default(''),
  emotion: z.enum(moods).default('平静'),
  ...anim,
})
export const triggers = [
  '指定时间',
  '突破历史最高',
  '跌破历史最低',
  '大幅上涨',
  '大幅下跌',
  '趋势反转',
  '重大事件',
  '图片节点',
  '音乐节拍',
] as const
export const cameraPoint = z.object({
  at: unit,
  x: time.max(100),
  y: time.max(100),
  scale: num.min(0.75).max(1.8),
  rotation: num.min(-6).max(6),
})
export type CameraPoint = z.infer<typeof cameraPoint>
export const curves = ['柔和', '连续', '线性', '渐快', '渐慢'] as const
export const clip = z.object({
  curve: z.enum(curves).default('柔和'),
  pointsCamera: z
    .array(cameraPoint)
    .max(48)
    .default([])
    .refine((keys) => keys.every((k, i) => i === 0 || keys[i - 1].at < k.at), '关键帧时间必须递增'),
  id,
  name: str,
  kind: z.enum(['图片', '视频', '字幕', '镜头', '特效', '音乐', '音效']),
  start: time,
  duration: seconds,
  asset: id.optional(),
  bind: id.optional(),
  date: date.optional(),
  pause: z.boolean().default(false),
  mode: str.default(''),
  text: str.default(''),
  x: num.default(50),
  y: num.default(50),
  scale: positive.default(1),
  rotation: num.default(0),
  opacity: unit.default(1),
  radius: time.default(0),
  border: time.default(0),
  shadow: time.default(0),
  fit: z.enum(['cover', 'contain']).default('cover'),
  filter: z.enum(filters).default('原图'),
  cropX: num.default(50),
  cropY: num.default(50),
  color: color.default('#ffffff'),
  font: str.default(''),
  size: positive.default(36),
  line: positive.default(1.4),
  spacing: num.default(2),
  align: z.enum(['left', 'center', 'right']).default('center'),
  stroke: time.default(0),
  volume: time.max(1).default(0.65),
  offset: time.default(0),
  loop: z.boolean().default(false),
  duck: z.boolean().default(true),
  intensity: time.default(1),
  speed: positive.default(1),
  trigger: z.enum(triggers).default('指定时间'),
  count: time.max(500).default(60),
  seed: num.default(13),
  ...anim,
})
export const asset = z.object({
  id,
  name: str,
  type: z.enum(['图片', '视频', '音乐', '音效']),
  ext: z.enum(['jpg', 'jpeg', 'webp', 'png', 'mp4', 'webm', 'mp3', 'wav', 'aac', 'm4a']),
  group: str.default(''),
  wave: z.array(unit).default([]),
  beats: z.array(time).default([]),
  length: time.optional(),
})
const bookend = z.object({ enabled: z.boolean().default(true), template: str, duration: seconds, text: str })
const project = z.object({
  version: z.literal(1),
  id,
  name: str.min(1),
  life: z.object({
    start: date,
    end: date,
    birth: date.optional(),
    initial: positive.default(100),
    period: z.enum(['日线', '周线', '月线', '季线', '年线', '自定义']).default('月线'),
    days: positive.int().default(10),
  }),
  video: z
    .object({
      width: num.int().min(240).max(7680).multipleOf(2).default(1080),
      height: num.int().min(240).max(7680).multipleOf(2).default(1920),
      fps: z.union([z.literal(24), z.literal(30), z.literal(60)]).default(60),
      target: seconds.nullable().default(45),
    })
    .default({}),
  settings: z
    .object({
      story: z.enum(storyKinds).default('人生'),
      metric: z.string().max(14).default(''),
      customCategories: z.string().max(200).default(''),
      title: str.default('人生 K 线'),
      subtitle: str.default('LIFE MARKET INDEX'),
      author: str.default(''),
      font: str.default('Noto Sans SC'),
      up: color.default('#ff504c'),
      down: color.default('#10d5a1'),
      background: color.default('#080d16'),
      backdrop: id.optional(),
      theme: z.enum(themes).default(themes[0]),
      intensity: z.enum(['普通', '强化', '电影', '极致']).default('电影'),
      reduced: z.boolean().default(false),
      indicators: z.array(str).default(['MA5', 'MA20', '模拟成交量', '累计涨跌']),
      hidden: z.array(str).default([]),
      locked: z.array(str).default([]),
      order: z.array(z.enum(tracks)).default([...tracks]),
      beats: z.array(time).default([]),
    })
    .default({}),
  intro: bookend.default({ enabled: true, template: '人生行情启动', duration: 3, text: '人生行情加载中…' }),
  outro: bookend.default({
    enabled: true,
    template: '历史行情归档',
    duration: 4,
    text: '人生 K 线，未完待续',
  }),
  segments: z.array(segment).default([]),
  events: z.array(event).default([]),
  clips: z.array(clip).default([]),
  assets: z.array(asset).default([]),
})
export type Project = z.infer<typeof project>
export type TrendSegment = z.infer<typeof segment>
export type LifeEvent = z.infer<typeof event>
export type MediaAsset = z.infer<typeof asset>
export type Clip = z.infer<typeof clip>
export type ImageClip = Clip
export type VideoClip = Clip
export type AudioClip = Clip
export type SubtitleClip = Clip
export type CameraKeyframe = Clip
export type EffectClip = Clip
export type ProjectSettings = Project['settings']
export type LifeTimeline = Project['life']
export type VisualTheme = ProjectSettings['theme']
export type EmotionPreset = TrendSegment['emotion']
export type IntroSettings = Project['intro']
export type OutroSettings = Project['outro']
export type RenderSettings = Project['video'] & {
  filename: string
  bitrate: number
  audioBitrate: number
  folder: string
  frame?: number
  quick: boolean
}
export type CandleData = z.infer<typeof candle> & { date: string; segment: string }
export const uid = () => crypto.randomUUID()
export const file = (a: MediaAsset) => a.id + '.' + a.ext
export function parseProject(raw: any) {
  if (raw.version === 0) raw = { ...raw, version: 1, clips: raw.clips ?? [] }
  const p = project.parse(raw)
  const ids = [...p.assets, ...p.clips, ...p.events, ...p.segments].map((i) => i.id)
  if (new Set(ids).size !== ids.length) throw Error('对象 ID 重复')
  if (new Set(p.settings.order).size !== tracks.length) throw Error('轨道不完整')
  return p
}
export function references(p: Project) {
  const check = (key: string | undefined, type: string) => {
    if (key && !p.assets.some((a) => a.id === key && a.type === type))
      throw Error('素材缺失或类型不符 ' + key)
  }
  check(p.settings.backdrop, '图片')
  for (const e of p.events) {
    e.images.forEach((i) => check(i, '图片'))
    check(e.music, '音乐')
    check(e.sound, '音效')
    check(e.video, '视频')
  }
  for (const c of p.clips) {
    if (c.bind && ![...p.events, ...p.segments].some((i) => i.id === c.bind))
      throw Error('片段绑定失效 ' + c.name)
    if (['图片', '视频', '音乐', '音效'].includes(c.kind) && !c.asset) throw Error('素材缺失 ' + c.name)
    check(c.asset, c.kind)
  }
}
export const today = () =>
  new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10)
export function blank(name: string) {
  const end = today(),
    start = end.slice(0, 4) + '-01-01'
  return parseProject({
    version: 1,
    id: uid(),
    name,
    life: { start, end },
    segments: [{ id: uid(), name: '起始阶段', start, end, trend: '窄幅横盘', change: 0 }],
  })
}
