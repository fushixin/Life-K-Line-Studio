import { neutral } from './engine/camera'
import { directSample } from './direction'
import {
  blank,
  categories,
  clip,
  event,
  parseProject,
  segment,
  uid,
  type Project,
  type StoryKind,
  type TrendSegment,
  type LifeEvent,
  type VisualTheme,
} from './model'
import { day, iso, plan, type TimelineMapping } from './engine'

type Chapter = [
  name: string,
  value: number,
  trend: TrendSegment['trend'],
  mood: LifeEvent['emotion'],
  line: string,
  photo?: string,
]
interface Profile {
  metric: string
  title: string
  tag: string
  theme: VisualTheme
  accent: string
  background: string
  initial: number
  camera: LifeEvent['camera']
  dates: [string, string, string]
  intro: string
  end: string
  closing: string
  chapters: Chapter[]
}
export const stories: Record<StoryKind, Profile> = {
  人生: {
    metric: '人生指数',
    title: '我的人生 K 线',
    tag: 'LIFE MARKET INDEX',
    theme: '暗黑金融终端',
    accent: '#63e3c6',
    background: '#080d16',
    initial: 100,
    camera: '自动跟随',
    dates: ['人生起始', '人生结束', '经历时长'],
    intro: '人生行情加载中…',
    end: '人生回顾',
    closing: '人生 K 线，未完待续',
    chapters: [
      ['童年', 133, '缓慢上涨', '成长', '记忆里的夏天，从一声蝉鸣开始。', 'dawn'],
      ['求学', 170, '震荡上涨', '平静', '第一次在车票上，看到自己的名字。'],
      ['毕业', 210, '快速拉升', '高光', '散场之后，我们各自出发。', 'summit'],
      ['挫折', 115, '震荡下跌', '迷茫', '有些路，我走了两遍。'],
      ['新生活', 250, 'V 型反转', '重启', '这一次，我自己选方向。', 'night'],
    ],
  },
  爱情: {
    metric: '感情温度',
    title: '我们之间的最后一根 K 线',
    tag: 'OUR STORY',
    theme: '电影级人生回忆',
    accent: '#ff9fae',
    background: '#1a101b',
    initial: 10,
    camera: '缓慢推镜',
    dates: ['相识日期', '离别日期', '相伴时长'],
    intro: '那天，你说，往里坐一点。',
    end: '本段感情已结束交易',
    closing: '谢谢你，曾经让我拥有过历史最高点。',
    chapters: [
      ['初次相遇', 25, '缓慢上涨', '平静', '下雨的傍晚，我们躲进同一个屋檐。', 'dawn'],
      ['逐渐熟悉', 45, '震荡上涨', '浪漫', '回家的路，开始多绕一站。'],
      ['确定关系', 75, '快速拉升', '热血', '你把手伸过来，我就牵住了。'],
      ['热恋时期', 98, '单边上涨', '高光', '那时候，我们都以为这就是永远。', 'summit'],
      ['平淡生活', 92, '高位震荡', '平静', '两把牙刷，周末的菜场。'],
      ['第一次争吵', 65, '震荡下跌', '迷茫', '那晚，谁都没说晚安。'],
      ['和好如初', 90, 'V 型反转', '浪漫', '你拎着两碗面，站在门口。', 'moon'],
      ['渐渐疏远', 50, '震荡下跌', '压抑', '从无话不说，到只剩一句“在忙”。'],
      ['最后的挽留', 68, '趋势突破', '悲伤', '我把那条消息，删了又写。'],
      ['正式分手', 5, '断崖式下跌', '崩溃', '这一次，你没有回头。'],
      ['彻底离别', 5, '窄幅横盘', '释怀', '最后一张合照，留在了那个夏天。', 'night'],
    ],
  },
  友情: {
    metric: '默契指数',
    title: '后来，我们各奔东西',
    tag: 'SIDE BY SIDE',
    theme: '地球 Online',
    accent: '#8fe8cb',
    background: '#071f24',
    initial: 12,
    camera: '快速拉镜',
    dates: ['相遇日期', '回望日期', '相识时长'],
    intro: '从同桌到老朋友',
    end: '友情纪念册',
    closing: '下次见面，还是老地方。',
    chapters: [
      ['相识', 36, '缓慢上涨', '成长', '你说，橡皮借我一下。', 'dawn'],
      ['并肩', 72, '震荡上涨', '热血', '下课铃响，球场见。'],
      ['旅行', 95, '快速拉升', '高光', '我们把车票夹进同一本书。', 'summit'],
      ['远行', 42, '缓慢阴跌', '沉淀', '时差有八个小时。'],
      ['重逢', 86, 'V 型反转', '释怀', '你一开口，我就笑了。', 'moon'],
    ],
  },
  亲情: {
    metric: '陪伴指数',
    title: '回家的路',
    tag: 'BACK HOME',
    theme: '电影级人生回忆',
    accent: '#ffc583',
    background: '#21150e',
    initial: 65,
    camera: '定格',
    dates: ['记忆起点', '回望日期', '记录时长'],
    intro: '家门口的灯亮了',
    end: '家庭相册',
    closing: '回去的每一步，都有人等。',
    chapters: [
      ['童年', 90, '缓慢上涨', '成长', '那时牵着你的手就能去很远的地方。', 'dawn'],
      ['离家', 38, '单边下跌', '悲伤', '你把水果塞进了行李箱。'],
      ['牵挂', 58, '震荡上涨', '平静', '电话里还是那句，吃饭了吗？'],
      ['团聚', 96, '快速拉升', '高光', '今天，一家人都在。', 'night'],
      ['守候', 88, '高位震荡', '沉淀', '这一次，换我来接你。', 'summit'],
    ],
  },
  事业: {
    metric: '事业指数',
    title: '从零开始的日子',
    tag: 'WORK IN PROGRESS',
    theme: '高燃人生逆袭',
    accent: '#ffb546',
    background: '#111725',
    initial: 20,
    camera: '快速推镜',
    dates: ['起步日期', '复盘日期', '奋斗时长'],
    intro: '第一张工牌，第一份计划',
    end: '阶段复盘',
    closing: '走过的弯路，也算数。',
    chapters: [
      ['入行', 43, '单边上涨', '成长', '第一天，我最早到。', 'night'],
      ['晋升', 86, '趋势突破', '高光', '会议室里，第一次由我开场。'],
      ['失利', 25, '断崖式下跌', '崩溃', '项目停了，白板还没擦。', 'moon'],
      ['转型', 63, 'V 型反转', '重启', '清空桌面，重新出发。'],
      ['突破', 125, '快速拉升', '热血', '凌晨四点，第一笔订单来了。', 'summit'],
    ],
  },
  情绪: {
    metric: '心情指数',
    title: '等到天亮',
    tag: 'INNER WEATHER',
    theme: '至暗时刻与重启',
    accent: '#a4bdff',
    background: '#0d122a',
    initial: 60,
    camera: '全景回顾',
    dates: ['记录起点', '记录终点', '观察时长'],
    intro: '把今天的心情记下来',
    end: '心情手记',
    closing: '今天，我想出去走走。',
    chapters: [
      ['平静', 61, '窄幅横盘', '平静', '一杯茶，一本没看完的书。', 'moon'],
      ['焦虑', 35, '震荡下跌', '迷茫', '脑海里有很多声音。'],
      ['低谷', 12, '缓慢阴跌', '悲伤', '又是一个很长的夜晚。', 'night'],
      ['沉淀', 32, '低位筑底', '沉淀', '把窗帘拉开了一点。'],
      ['释怀', 78, '缓慢上涨', '重生', '风里有青草的味道。', 'dawn'],
    ],
  },
  自定义: {
    metric: '故事指数',
    title: '我的故事',
    tag: 'PERSONAL STORY',
    theme: '暗黑金融终端',
    accent: '#baa8ff',
    background: '#161328',
    initial: 30,
    camera: '局部放大',
    dates: ['开始日期', '结束日期', '故事跨度'],
    intro: '故事从这里开始',
    end: '故事回顾',
    closing: '写下属于你的下一页。',
    chapters: [
      ['开端', 50, '单边上涨', '平静', '故事发生的那天。', 'dawn'],
      ['转折', 24, '震荡下跌', '迷茫', '计划之外的改变。'],
      ['结局', 70, '快速拉升', '成长', '把答案留给明天。', 'summit'],
    ],
  },
}
export const metric = (p: Project) => p.settings.metric.trim() || stories[p.settings.story].metric
export const eventLabel = (p: Project) =>
  p.settings.story === '自定义' ? '故事事件' : p.settings.story + '事件'
export function eventTypes(p: Project) {
  const { story, customCategories } = p.settings
  return [
    ...new Set([
      ...customCategories
        .split(/[,，、]/)
        .map((x) => x.trim())
        .filter(Boolean),
      ...(story === '人生' ? categories : stories[story].chapters.map((c) => c[0])),
      '自定义',
    ]),
  ]
}
export function storyStats(p: Project, m: TimelineMapping) {
  const { peak, dd } = m.stats.at(-1)!
  return { days: day(p.life.end) - day(p.life.start), peak, last: m.candles.at(-1)!.close, dd }
}
export const recap = '故事统计'
export function setKind(p: Project, kind: StoryKind) {
  const before = stories[p.settings.story],
    next = stories[kind]
  if (p.settings.story === kind) return
  if (!p.settings.metric || p.settings.metric === before.metric) p.settings.metric = next.metric
  if ([before.title, '人生 K 线'].includes(p.settings.title)) p.settings.title = next.title
  if (p.settings.subtitle === before.tag) p.settings.subtitle = next.tag
  if (p.outro.text === before.closing) p.outro.text = next.closing
  if (p.intro.text === before.intro) p.intro.text = next.intro
  p.settings.story = kind
}
export interface StoryInput {
  kind: StoryKind
  name: string
  start: string
  end: string
  metric: string
  script: boolean
  media?: boolean
  music?: boolean
}
function addMusic(p: Project, quietEnding = false) {
  const music = p.assets.find((a) => a.type === '音乐' && a.id === 'bgm')
  if (!music) return
  const timeline = plan(p)
  p.clips.push(
    clip.parse({
      id: uid(),
      name: music.name,
      kind: '音乐',
      asset: music.id,
      start: 0,
      duration: quietEnding ? timeline.starts[p.segments.at(-1)!.id] : timeline.duration,
      volume: 0.48,
      fadeIn: 1.2,
      fadeOut: quietEnding ? 0.35 : 2.4,
      loop: true,
    }),
  )
}
export function makeStory(input: StoryInput, assets: Project['assets'] = [], profile = stories[input.kind]) {
  const { kind, name, start, end, script } = input
  const p = blank(name.trim())
  const count = profile.chapters.length,
    span = day(end) - day(start) + 1
  if (!Number.isFinite(span) || span < 1) throw Error('请选择有效的起止日期')
  if (script && span < count) throw Error('此脚本至少需要 ' + count + ' 个自然日，可改为自由创作')
  Object.assign(p.life, { start, end, initial: profile.initial })
  Object.assign(p.settings, {
    story: kind,
    metric: input.metric.trim() || profile.metric,
    title: kind === '人生' && !script ? '人生 K 线' : name.trim(),
    subtitle: profile.tag,
    background: profile.background,
    theme: profile.theme,
  })
  if (kind !== '人生' || script) {
    p.intro.text = profile.intro
    p.outro = { enabled: true, template: recap, text: profile.closing, duration: 6 }
    p.settings.indicators = ['MA5', 'MA20']
  }
  p.assets = structuredClone(
    assets.filter((a) => (a.type === '音乐' ? input.music !== false : script && input.media !== false)),
  )
  if (!script) {
    Object.assign(p.segments[0], { start, end })
    addMusic(p)
    return parseProject(p)
  }
  const love = kind === '爱情'
  p.life.period = '自定义'
  p.life.days = Math.max(1, Math.round(span / (count * 10)))
  const available = (id?: string) => (p.assets.some((a) => a.id === id) ? id : undefined)
  p.settings.backdrop = available(love ? 'moon' : 'summit')
  p.segments = []
  const boundary = (i: number) => iso(day(start) + Math.floor((i * span) / count))
  for (const [i, [name, value, trend, emotion, line, photo]] of profile.chapters.entries()) {
    const first = boundary(i),
      last = i === count - 1,
      endDate = last ? end : iso(day(boundary(i + 1)) - 1)
    const section = segment.parse({
      id: uid(),
      name,
      start: first,
      end: endDate,
      trend,
      mode: '结束指数',
      target: value,
      volatility: love && [3, 9, 10].includes(i) ? 0 : love && i === 4 ? 1 : 4,
      emotion,
      seed: 907 + i,
      bounce: trend === '高位震荡' ? 1 : 4,
      duration: 3,
    })
    p.segments.push(section)
    const image = available(photo),
      pause = last || (love && i === 3)
    const duration = pause ? 3.5 : 2.45
    const display = pause && image ? '全屏电影' : '悬浮回忆'
    const milestone = event.parse({
      id: uid(),
      title: name,
      category: name,
      sentiment:
        emotion === '崩溃'
          ? '重大利空'
          : emotion === '高光'
            ? '重大利好'
            : emotion === '压抑' || emotion === '悲伤'
              ? '普通利空'
              : '中性事件',
      date: last ? end : first,
      emotion,
      pause,
      duration,
      importance: pause ? '重大' : '重要',
      images: image ? [image] : [],
      display,
      subtitle: display === '全屏电影' ? line : '',
      camera: emotion === '崩溃' ? '镜头震动' : profile.camera,
      effect: emotion === '高光' ? '粒子爆发' : emotion === '崩溃' ? '故障艺术' : '',
      animationIn: pause ? '电影推镜' : '缩放淡入',
      animationOut: last && love ? '粒子消散' : emotion === '高光' ? '胶片燃烧' : '淡出',
      fadeOut: pause ? 1.1 : 0.4,
      sound: emotion === '高光' ? available('chime') : undefined,
    })
    p.events.push(milestone)
    if (display !== '全屏电影')
      p.clips.push(
        clip.parse({
          id: uid(),
          name,
          kind: '字幕',
          mode: '电影字幕',
          text: line,
          bind: milestone.id,
          start: 0,
          duration,
          y: 92,
          size: 37,
        }),
      )
  }
  if (love) directLove(p)
  addMusic(p, love)
  return parseProject(p)
}
export const loveDemo: StoryInput = {
  kind: '爱情',
  name: stories.爱情.title,
  start: '2021-05-20',
  end: '2025-05-20',
  metric: stories.爱情.metric,
  script: true,
}
type SampleKind = Exclude<StoryKind, '人生'>
const running: Profile = {
  ...stories.自定义,
  title: '第一次跑完十公里',
  metric: '单次跑距（公里）',
  initial: 1,
  intro: '第一天，绕着小区跑了一圈。',
  closing: '过了终点，我把号码布夹进了日记。',
  chapters: [
    ['晨跑', 3, '缓慢上涨', '成长', '六点的街上，只有我和送奶车。', 'dawn'],
    ['加练', 5, '震荡上涨', '热血', '今天想跑到河对岸再回来。'],
    ['停练', 2, '震荡下跌', '迷茫', '加班到深夜，跑鞋在门口放了一周。', 'night'],
    ['复跑', 8, '单边上涨', '重启', '又见到那辆送奶车了。'],
    ['冲线', 10, '缓慢上涨', '高光', '最后一公里，听见朋友喊我的名字。', 'summit'],
  ],
}
export const storySamples = {
  爱情: { profile: stories.爱情, start: loveDemo.start, end: loveDemo.end, cover: 'moon' },
  友情: { profile: stories.友情, start: '2012-09-01', end: '2024-09-01', cover: 'summit' },
  亲情: { profile: stories.亲情, start: '1995-01-31', end: '2025-01-29', cover: 'night' },
  事业: { profile: stories.事业, start: '2019-07-01', end: '2024-06-30', cover: 'summit' },
  情绪: { profile: stories.情绪, start: '2025-03-01', end: '2025-04-19', cover: 'moon' },
  自定义: { profile: running, start: '2025-04-01', end: '2025-06-29', cover: 'dawn' },
} satisfies Record<SampleKind, { profile: Profile; start: string; end: string; cover: string }>

export const sampleFile = (kind: StoryKind) => (kind === '人生' ? '人生行情' : kind + '故事') + '.lkproj'

export function storySample(kind: SampleKind, assets: Project['assets']) {
  const { profile, start, end, cover } = storySamples[kind]
  const p = makeStory(
    { kind, name: profile.title, start, end, metric: profile.metric, script: true },
    assets,
    profile,
  )
  if (kind === '自定义') p.settings.customCategories = p.events.map((e) => e.category).join('、')
  if (assets.some((a) => a.id === cover)) p.settings.backdrop = cover
  Object.assign(p.video, { width: 1920, height: 1080, fps: 60 })
  directSample(p)
  return p
}
export function loveSample(assets: Project['assets']) {
  return storySample('爱情', assets)
}
function directLove(p: Project) {
  const shots = [
    ['初遇 · 雨幕', '横向移镜', 1.18],
    ['同行 · 靠近', '缓慢推镜', 1.25],
    ['牵手 · 心跳', '快速推镜', 1.29],
    ['热恋 · 追光', '关键帧运镜', 1.35],
    ['日常 · 远景', '升降俯瞰', 1.15],
    ['争执 · 失衡', '旋转', 1.16],
    ['和好 · 回望', '弧线环绕', 1.18],
    ['疏远 · 退后', '快速拉镜', 1.24],
    ['挽留 · 近景', '局部放大', 1.22],
    ['分手 · 失重', '急坠回弹', 1.38],
    ['离别 · 远去', '关键帧运镜', 1.15],
  ] as const
  for (const [i, [name, mode, scale]] of shots.entries()) {
    const e = p.events[i]
    e.camera = '自动跟随'
    e.effect = ''
    const pointsCamera =
      i === 3
        ? [
            neutral(),
            { at: 0.43, x: 30, y: 62, scale: 1.34, rotation: -1.6 },
            { at: 0.75, x: 44, y: 54, scale: 1.25, rotation: 0 },
            neutral(1),
          ]
        : i === 10
          ? [
              neutral(),
              { at: 0.32, x: 63, y: 41, scale: 1.24, rotation: 0.8 },
              { at: 0.78, x: 35, y: 56, scale: 0.84, rotation: 0 },
              neutral(1),
            ]
          : []
    p.clips.push(
      clip.parse({
        name,
        mode,
        id: uid(),
        kind: '镜头',
        bind: e.id,
        start: 0,
        duration: e.duration,
        scale,
        pointsCamera,
      }),
    )
  }
  function fx(
    index: number,
    name: string,
    mode: string,
    color: string,
    count: number,
    opacity: number,
    x = 66,
    y = 38,
    speed = 1,
  ) {
    const e = p.events[index]
    p.clips.push(
      clip.parse({
        name,
        mode,
        id: uid(),
        kind: '特效',
        bind: e.id,
        start: 0,
        duration: e.duration,
        color,
        count,
        opacity,
        x,
        y,
        speed,
        seed: 650 + index,
        fadeIn: 0.45,
        fadeOut: 0.52,
      }),
    )
  }
  fx(0, '屋檐下', '斜雨', '#c4e8ff', 128, 0.8)
  fx(1, '灯火', '暖光散景', '#ffc29b', 46, 0.65)
  fx(2, '第一次心动', '镜头光晕', '#ffb9a4', 40, 0.87, 63, 34)
  fx(3, '落英', '飘落花瓣', '#ff9f9c', 55, 0.86)
  fx(3, '暮光', '镜头光晕', '#ffbf6a', 20, 0.75, 69, 36, 0.85)
  fx(5, '夜雨', '斜雨', '#92bdee', 146, 0.88)
  fx(6, '重逢', '暖光散景', '#ffb578', 64, 0.83)
  fx(7, '冷雨', '斜雨', '#97bce5', 181, 0.81)
  fx(8, '余晖', '镜头光晕', '#e0997a', 30, 0.75, 71, 39)
  fx(9, '破裂', '冲击碎光', '#70f8e7', 128, 0.95, 85, 48)
  fx(10, '散场', '暖光散景', '#8ac6ff', 38, 0.73)
  p.clips.push(
    clip.parse({
      kind: '特效',
      id: uid(),
      name: '序幕',
      mode: '暖光散景',
      color: '#ffb99e',
      count: 64,
      start: 0,
      duration: p.intro.duration,
      fadeIn: 0.6,
      fadeOut: 0.6,
      opacity: 0.95,
    }),
  )
}
