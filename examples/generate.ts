import sharp from 'sharp'
import fs from 'node:fs/promises'
import { random } from '../src/engine/candles'
import { parseProject } from '../src/model'
import { directSample } from '../src/direction'
await fs.mkdir('examples/media', { recursive: true })
const r = random(968)
const repeat = (n: number, f: (i: number) => string) => Array.from({ length: n }, (_, i) => f(i)).join('')
async function scene(
  key: string,
  h: number,
  sun: string,
  glow: string,
  haze: string,
  sky: string,
  city = false,
) {
  const w = 1920,
    x = 1360,
    y = h
  const grad = (name: string, a: string, b: string) =>
    '<linearGradient id="' +
    name +
    '" x2="0" y2="1"><stop stop-color="' +
    a +
    '"/><stop offset="1" stop-color="' +
    b +
    '"/></linearGradient>'
  let art =
    '<svg width="1920" height="1080" xmlns="http://www.w3.org/2000/svg"><defs>' +
    grad('sky', sky, haze) +
    '<radialGradient id="sun"><stop stop-color="' +
    sun +
    '"/><stop offset=".16" stop-color="' +
    glow +
    '"/><stop offset="1" stop-color="' +
    glow +
    '" stop-opacity="0"/></radialGradient>' +
    grad('ridge', '#050d18', '#122636') +
    '</defs><rect width="1920" height="1080" fill="url(#sky)"/><ellipse cx="' +
    x +
    '" cy="' +
    y +
    '" rx="1150" ry="590" fill="url(#sun)"/>'
  art += repeat(
    600,
    () =>
      '<circle cx="' +
      r() * w +
      '" cy="' +
      r() * 600 +
      '" r="' +
      r() * 1.4 +
      '" fill="white" opacity="' +
      r() * 0.72 +
      '"/>',
  )
  art += '<circle cx="' + x + '" cy="' + y + '" r="78" fill="' + sun + '"/>'
  art += repeat(380, () => {
    let cx = r() * w,
      cy = 100 + r() * 500
    return (
      '<ellipse cx="' +
      cx +
      '" cy="' +
      cy +
      '" rx="' +
      (30 + r() * 260) +
      '" ry="' +
      (0.5 + r() * 2.8) +
      '" fill="' +
      (r() > 0.5 ? sun : sky) +
      '" opacity="' +
      r() * 0.14 +
      '"/>'
    )
  })
  for (let k = 0; k < 8; k++) {
    const knots = Array.from({ length: 9 }, (_, j) =>
      Array.from({ length: Math.ceil(w / (320 / 2 ** j)) + 2 }, () => r() - 0.5),
    )
    function ridge(q: number) {
      return knots.reduce((s, arr, j) => {
        let v = q / (320 / 2 ** j),
          l = Math.floor(v),
          f = v - l
        return s + (arr[l] * (1 - f) + arr[l + 1] * f) * 215 * 0.56 ** j
      }, 0)
    }
    let pts = 'M0,1080 ',
      lastY = 0
    for (let q = 0; q < w; q += 2) {
      const depth = (q - x) / w
      lastY = y + 90 + k * 72 + ridge(q) - Math.abs(depth) * 300 + Math.sin(q / 120 + k * 4) * 44
      if (k === 6 && !city) lastY = q < 1490 ? lastY + 160 : 605 + (q - 1490) * 0.25 + ridge(q) * 0.33
      pts += 'L' + q + ',' + lastY.toFixed(1) + ' '
    }
    art += '<path d="' + pts + 'L1920 1080Z" fill="url(#ridge)" opacity="' + (0.18 + 0.1 * k) + '"/>'
    if (city && k > 2)
      art += repeat(56, (i) => {
        let a = i * 35,
          b = 280 + k * 92 - r() * 330
        return (
          '<rect x="' +
          a +
          '" y="' +
          b +
          '" width="38" height="900" fill="#061426" opacity="' +
          (0.18 + k * 0.1) +
          '"/>' +
          repeat(90, (j) =>
            r() > 0.5
              ? '<rect x="' +
                (a + (j % 5) * 7) +
                '" y="' +
                (b + 6 + Math.floor(j / 5) * 12) +
                '" width="3" height="5" opacity="' +
                r() +
                '" fill="' +
                (r() > 0.6 ? glow : sun) +
                '"/>'
              : '',
          )
        )
      })
  }
  if (!city) {
    art +=
      '<g fill="#040a11" transform="translate(1550 545)"><circle cx="0" cy="0" r="7"/><path d="M-4 5L-12 11L-16 36L-12 37L-8 20L-7 36L-12 70L-6 70L1 40L7 70L13 70L8 33L8 17L14 36L18 34L10 9L4 5Z"/></g>'
    art += repeat(
      13,
      () =>
        '<path transform="translate(' +
        (900 + r() * 340) +
        ' ' +
        (150 + r() * 180) +
        ') scale(' +
        (r() * 0.85 + 0.24) +
        ')" d="M-18 -6Q-8 -4 0 0 Q8 -9 17 -9Q7 -4 0 4Z" fill="#161721"/>',
    )
  }
  const { data, info } = await sharp(Buffer.from(art + '</svg>'))
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  for (let i = 0; i < data.length; i += 3) {
    const noise = (r() + r() - 1) * 15
    for (let j = 0; j < 3; j++) data[i + j] = Math.max(0, Math.min(255, data[i + j] + noise))
  }
  await sharp(data, { raw: info })
    .jpeg({ quality: 92 })
    .toFile('examples/media/' + key + '.jpg')
}
await scene('summit', 428, '#fff4c3', '#ff8e43', '#cd4e34', '#050e22')
await scene('dawn', 505, '#fff8da', '#feaf7d', '#d66f6a', '#122852')
await scene('night', 385, '#fdf4bb', '#25a8e1', '#a04273', '#030923', true)
await scene('moon', 260, '#e3fdff', '#539ec6', '#323259', '#010222')
function audio(key: string, len: number) {
  const hz = 44100,
    n = hz * len,
    b = Buffer.alloc(44 + 2 * n)
  b.write('RIFF')
  b.writeUInt32LE(b.length - 8, 4)
  b.write('WAVEfmt ', 8)
  b.writeUInt32LE(16, 16)
  b.writeUInt16LE(1, 20)
  b.writeUInt16LE(1, 22)
  b.writeUInt32LE(hz, 24)
  b.writeUInt32LE(hz * 2, 28)
  b.writeUInt16LE(2, 32)
  b.writeUInt16LE(16, 34)
  b.write('data', 36)
  b.writeUInt32LE(n * 2, 40)
  const wave: number[] = [],
    sin = (x: number) => Math.sin(2 * Math.PI * x)
  for (let i = 0; i < n; i++) {
    const t = i / hz,
      u = t % 0.5,
      section = t % 4,
      bass = [55, 43.654, 65.406, 49][Math.floor(t / 4) % 4]
    let v =
      sin(52 * u - 3 * Math.exp(-30 * u)) * Math.exp(-u * 13) * 0.34 +
      sin(t * bass) * Math.sin((Math.PI * section) / 4) * 0.22
    for (const m of [2, 3, 4, 6])
      v += 0.07 * sin(t * bass * m + 0.06 * sin(t * 0.6)) * Math.sin((Math.PI * section) / 4)
    for (let j = 0; j < 5; j++) {
      const a = u + j * 0.5,
        f = bass * [4, 6, 8, 12, 9, 8, 6, 8][(Math.floor(t * 2) + 8 - j) % 8]
      v += (sin(f * a) + 0.24 * sin(2 * f * a)) * 0.18 * Math.exp(-2 * a) * Math.min(1, a * 90)
    }
    if (key === 'chime') v = (sin(659 * t) + sin(988 * t) + sin(1319 * t)) * 0.27 * Math.exp(-t * 3)
    v *= Math.min(1, t * 8, (len - t) * 2)
    b.writeInt16LE(Math.round(Math.tanh(v) * 30000), 44 + i * 2)
    const k = Math.floor((i / n) * 900)
    wave[k] = Math.max(wave[k] || 0, Math.round(Math.abs(Math.tanh(v)) * 100) / 100)
  }
  return fs.writeFile('examples/media/' + key + '.wav', b).then(() => wave)
}
const wave = await audio('echo', 45)
await audio('chime', 2)
const segments = [
  ['初识世界', '1998-01-01', '2007-12-31', '缓慢上涨', 56, 7, 5, '成长', 0.32],
  ['青春序曲', '2008-01-01', '2015-12-31', '宽幅横盘', 0, 6, 7, '平静', 0.42],
  ['逐梦之路', '2016-01-01', '2021-12-31', '震荡上涨', 128, 9, 8, '热血', 0.86],
  ['至暗时刻', '2022-01-01', '2023-06-30', '断崖式下跌', -58, 4, 6, '崩溃', 2],
  ['沉淀蓄力', '2023-07-01', '2024-12-31', '低位筑底', 3, 4, 5, '沉淀', 2],
  ['破茧重生', '2025-01-01', '2026-12-14', 'V 型反转', 120, 5, 6, '重生', 2],
].map(([name, start, end, trend, change, duration, volatility, emotion, density], i) => ({
  id: 's' + i,
  name,
  start,
  end,
  trend,
  change,
  duration,
  volatility,
  emotion,
  density,
  seed: [19, 51, 1033, 84, 214, 912][i],
}))
const p = parseProject({
  version: 1,
  id: 'sample',
  name: '我的人生 K 线',
  settings: {
    order: ['走势', '事件', '图片', '字幕', '音乐', '视频', '镜头', '特效', '音效'],
    backdrop: 'summit',
    title: '人生 K 线',
    subtitle: 'LIFE MARKET INDEX',
    author: 'LIFE STUDIO',
  },
  life: { start: '1998-01-01', end: '2026-12-14', birth: '1998-01-01' },
  video: { width: 1920, height: 1080 },
  segments,
  assets: [
    ...['summit', 'dawn', 'night', 'moon'].map((id, i) => ({
      id,
      name: ['日落山巅', '远山晨曦', '流光之城', '静谧蓝夜'][i],
      ext: 'jpg',
      type: '图片',
    })),
    { id: 'echo', type: '音乐', name: 'Echoes of Life', length: 45, ext: 'wav', wave },
    { id: 'chime', name: '星光', type: '音效', length: 2, ext: 'wav' },
  ],
  events: [
    { id: 'e1', date: '2004-09-01', title: '第一次上学', images: ['dawn'], duration: 2.5 },
    {
      id: 'e2',
      date: '2012-07-01',
      title: '毕业旅行',
      images: ['moon', 'night', 'dawn'],
      display: '照片墙',
      duration: 3,
    },
    {
      id: 'e3',
      date: '2018-07-01',
      title: '初入职场',
      importance: '重要',
      sentiment: '普通利好',
      duration: 3.8,
      sound: 'chime',
      emotion: '热血',
    },
    {
      id: 'e4',
      date: '2022-09-30',
      title: '告别熟悉的城市',
      subtitle: '有些结束，也是一种开始',
      duration: 3,
      importance: '重大',
      display: '全屏电影',
      images: ['night'],
      pause: true,
      animationIn: '碎片拼合',
      animationOut: '碎片飞散',
      sound: 'chime',
      emotion: '迷茫',
    },
    {
      id: 'e5',
      date: '2025-08-01',
      title: '重新出发',
      display: '胶片回忆',
      images: ['dawn'],
      importance: '重要',
      duration: 2.3,
      sound: 'chime',
      emotion: '重启',
    },
  ],
  clips: [
    ...[
      '世界很大，我想慢慢长大。',
      '每一次出发，都离梦想更近一步。',
      '那一年，我开始追逐自己的光。',
      '有些路，需要一个人走完。',
      '沉默的日子里，也在生长。',
      '下一站，由我自己定义。',
    ].map((text, i) => ({
      id: 't' + i,
      name: text,
      text,
      kind: '字幕',
      mode: '电影字幕',
      start: [4, 11, 16.5, 30, 33, 36][i],
      duration: [5, 4.5, 6.8, 3, 3, 4.6][i],
      size: 38,
      y: 91,
    })),
    {
      id: 'a1',
      asset: 'echo',
      kind: '音乐',
      name: 'Echoes of Life',
      start: 0,
      duration: 45,
      volume: 0.62,
      fadeOut: 2,
    },
    {
      id: 'f1',
      kind: '特效',
      name: '金色微光',
      mode: '能量粒子',
      color: '#ffb455',
      start: 14,
      duration: 10,
      count: 100,
    },
    { id: 'f2', kind: '特效', name: '星火', mode: '粒子爆发', color: '#ffc87b', start: 38, duration: 2 },
    { id: 'k1', kind: '镜头', name: '推进', mode: '缓慢推镜', start: 15, duration: 9, scale: 1.08 },
  ],
})
directSample(p)
await fs.writeFile('examples/project.json', JSON.stringify(p, null, 2))
