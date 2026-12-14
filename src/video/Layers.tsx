import { type View } from '../engine/camera'
import { AbsoluteFill, Img, OffthreadVideo, Sequence, Audio, useVideoConfig } from 'remotion'
import { clamp, random, type TimelineMapping } from '../engine'
import { type CSSProperties } from 'react'
import { type Clip, type LifeEvent, type Project } from '../model'
import { ease } from './Chart'
export const center: CSSProperties = { justifyContent: 'center', alignItems: 'center', textAlign: 'center' }
export const cover: CSSProperties = { width: '100%', height: '100%', objectFit: 'cover' }
export type MediaUrl = (id?: string) => string
export function motion(c: Clip | LifeEvent, u: number) {
  const enter = ease(u / (c.fadeIn || 0.0001)),
    leave = ease((c.duration - u) / (c.fadeOut || 0.0001)),
    a = 1 - enter,
    b = 1 - leave
  const x = c.animationIn === '滑入' ? a * -60 : c.animationOut === '滑出' ? b * 80 : 0
  const scale =
    1 +
    (c.animationIn === '放大'
      ? -0.6 * a
      : c.animationIn === '缩放淡入'
        ? -0.15 * a
        : c.animationIn === '电影推镜'
          ? (u / c.duration) * 0.11
          : 0) -
    (c.animationOut === '缩小' ? 0.6 * b : c.animationOut === '档案归档' ? 0.94 * b : 0)
  const cut = c.animationIn === '胶片展开' ? a * 50 : c.animationOut === '胶片收回' ? b * 50 : 0
  return {
    opacity: enter * leave,
    transform: 'translateX(' + x + '%) scale(' + scale + ')',
    clipPath: c.animationIn === '光线扫描' ? 'inset(0 ' + a * 100 + '% 0 0)' : 'inset(' + cut + '% 0)',
  }
}
const filters: Record<string, string> = {
  原图: 'none',
  黑白: 'grayscale(1)',
  暖色: 'sepia(.28) saturate(1.4)',
  冷色: 'hue-rotate(20deg) saturate(.75)',
  胶片: 'sepia(.21) contrast(1.2)',
  怀旧: 'sepia(.74)',
}
function Photo({ url, c, u, style }: { url: string; c: Clip | LifeEvent; u: number; style: CSSProperties }) {
  const intro = c.animationIn === '碎片拼合' || ('display' in c ? c.display : c.mode) === '记忆碎片',
    out = c.animationOut === '碎片飞散'
  const exit = 1 - ease((c.duration - u) / (c.fadeOut || 0.5))
  if (exit > 0 && ['粒子消散', '胶片燃烧'].includes(c.animationOut)) {
    const burn = c.animationOut === '胶片燃烧',
      r = random(315)
    const front = (y: number) =>
      1110 - exit * 1220 + Math.sin(y * 0.011 + exit * 5) * 56 + Math.sin(y * 0.027) * 26
    const edge = Array.from({ length: 151 }, (_, i) => {
      const y = (i * 1000) / 150
      return [front(y) + r() * 22, y]
    })
    return (
      <AbsoluteFill>
        <AbsoluteFill
          style={{
            clipPath:
              'polygon(0 0,' + edge.map(([x, y]) => x / 10 + '% ' + y / 10 + '%').join(',') + ',0 100%)',
          }}
        >
          <Img src={url} style={style} />
        </AbsoluteFill>
        <svg
          viewBox="0 0 1000 1000"
          preserveAspectRatio="none"
          style={{ width: '100%', height: '100%', position: 'absolute' }}
        >
          {burn &&
            [54, 21, 6, 2].map((size, i) => (
              <polyline
                key={i}
                points={edge.map((pt) => pt.join(',')).join(' ')}
                stroke={['#ff36114d', '#fd5d1bb0', '#ffb33c', '#fffadb'][i]}
                strokeWidth={size}
                fill="none"
                strokeLinejoin="round"
                style={{ filter: 'blur(' + size * 0.29 + 'px)' }}
              />
            ))}
          {Array.from({ length: burn ? 130 : 480 }, (_, i) => {
            const y = r() * 1100,
              life = (r() + exit * (burn ? 2 : 1.3)) % 1,
              x = front(y) + life * (r() * 330 + 48)
            return (
              <circle
                key={i}
                cx={x}
                cy={y - life * (r() * 160 + 40)}
                r={0.8 + r() * (burn ? 3 : 5)}
                opacity={1 - life}
                fill={burn ? (i % 2 ? '#fff9bf' : '#ff8039') : i % 3 ? '#ffeeed' : '#ffa3bb'}
              />
            )
          })}
        </svg>
      </AbsoluteFill>
    )
  }
  const fly =
    (intro ? 1 - ease(u / (c.fadeIn || 0.5)) : 0) +
    (out ? 1 - ease((c.duration - u) / (c.fadeOut || 0.5)) : 0)
  if (!fly) return <Img src={url} style={style} />
  const r = random(112)
  return (
    <AbsoluteFill>
      {Array.from({ length: 30 }, (_, i) => {
        const x = (Math.floor(i / 2) % 5) * 20,
          y = (Math.floor(i / 10) * 100) / 3
        const triangle =
          i % 2
            ? [
                [x + 20, y],
                [x + 20, y + 100 / 3],
                [x, y + 100 / 3],
              ]
            : [
                [x, y],
                [x + 20, y],
                [x, y + 100 / 3],
              ]
        return (
          <AbsoluteFill
            key={i}
            style={{
              clipPath: 'polygon(' + triangle.map(([a, b]) => a + '% ' + b + '%').join(',') + ')',
              transformOrigin: x + 10 + '% ' + (y + 16) + '%',
              transform:
                'translate(' +
                (r() - 0.5) * fly * 120 +
                '%,' +
                (r() - 0.5) * fly * 120 +
                '%) rotate(' +
                (r() - 0.5) * fly * 180 +
                'deg)',
            }}
          >
            <Img src={url} style={style} />
          </AbsoluteFill>
        )
      })}
    </AbsoluteFill>
  )
}
export function Memory({
  c,
  u,
  url,
  view,
  reduced,
}: {
  c: LifeEvent | Clip
  u: number
  url: MediaUrl
  view: View
  reduced: boolean
}) {
  const e = 'images' in c ? c : undefined,
    a = 'kind' in c ? c : undefined,
    mode = e?.display ?? a?.mode,
    ids = e?.images ?? (a?.asset ? [a.asset] : [])
  const card = mode === '悬浮回忆',
    film = mode === '胶片回忆',
    wall = mode === '照片墙',
    archive = mode === '时间档案',
    bg = mode === '背景融合'
  if (!ids.length && card && !e?.video && e) return null
  const fixed = ids.map((id) => e?.styles[id]?.seconds ?? 0),
    share = (c.duration - fixed.reduce((n, s) => n + s, 0)) / Math.max(1, fixed.filter((s) => !s).length)
  let stop = 0
  const tr = motion(c, u),
    size = a?.scale ?? (card ? 0.36 : film || archive ? 0.75 : 1),
    photo = ids.find((_id, i) => (stop += fixed[i] || share) > u) ?? ids.at(-1)
  const drift = ease(u / c.duration)
  const travel = (view.zoom - 1) * 0.25 - view.depth * 0.085
  const style: CSSProperties = {
    ...cover,
    objectFit: a?.fit ?? 'cover',
    objectPosition: (a?.cropX ?? 50) + '% ' + (a?.cropY ?? 50) + '%',
    filter: a ? filters[a.filter] : film ? filters.胶片 : 'none',
    transform: reduced
      ? 'none'
      : e && !wall
        ? 'translate(' +
          (view.dx * 2.3 + 1.2 - 2.4 * drift) +
          '%,' +
          view.dy * 2.3 +
          '%) rotate(' +
          view.roll * 0.25 +
          'deg) scale(' +
          Math.max(1.095, 1.15 + travel + 0.045 * drift) +
          ')'
        : 'scale(' + (1 + 0.045 * drift) + ')',
  }
  function styled(id: string) {
    const opt = e?.styles[id]
    return opt
      ? {
          ...style,
          opacity: opt.opacity,
          objectPosition: opt.cropX + '% ' + opt.cropY + '%',
          objectFit: opt.fit,
          transform: style.transform + ' rotate(' + opt.rotation + 'deg) scale(' + opt.scale + ')',
          filter: filters[opt.filter],
        }
      : style
  }
  return (
    <AbsoluteFill
      style={{
        ...tr,
        ...(reduced || e?.display === '全屏电影' ? { transform: 'none' } : {}),
        opacity: tr.opacity * (a?.opacity ?? 1) * (bg ? 0.26 : 1),
        background: card || a || bg ? 'transparent' : '#04080de8',
      }}
    >
      <div
        style={{
          position: 'absolute',
          left: (a?.x ?? (card ? 65 : 50)) + '%',
          top: (a?.y ?? (card ? 39 : 50)) + '%',
          width: size * 100 + '%',
          height: size * 100 + '%',
          transform: 'translate(-50%,-50%) rotate(' + (a?.rotation ?? (film ? -3 : 0)) + 'deg)',
          borderRadius: a?.radius ?? (card ? 22 : 0),
          boxShadow: '0 18px ' + (a?.shadow ?? 60) + 'px #0009',
          border: film
            ? '28px dashed #151317'
            : (a?.border ?? (card || archive ? 3 : 0)) + 'px solid ' + (a?.color ?? '#fff9'),
          overflow: 'hidden',
          background:
            bg || ['粒子消散', '胶片燃烧', '碎片飞散'].includes(c.animationOut) ? 'none' : '#08101c',
        }}
      >
        {wall ? (
          ids.map((id, i) => {
            const cols = Math.ceil(Math.sqrt(ids.length)),
              rows = Math.ceil(ids.length / cols)
            return (
              <div
                key={i}
                style={{
                  position: 'absolute',
                  left: (((i % cols) + 0.025) * 100) / cols + '%',
                  top: ((Math.floor(i / cols) + 0.03) * 100) / rows + '%',
                  width: 95 / cols + '%',
                  height: 94 / rows + '%',
                  overflow: 'hidden',
                  border: '7px solid #eee',
                  transform:
                    'rotate(' +
                    (i % 2 ? 2 : -2) +
                    'deg) scale(' +
                    ease((u - (i * c.duration * 0.45) / ids.length) / 0.4) +
                    ')',
                }}
              >
                <Img src={url(id)} style={styled(id)} />
              </div>
            )
          })
        ) : photo ? (
          reduced ? (
            <Img src={url(photo)} style={styled(photo)} />
          ) : (
            <Photo c={c} url={url(photo)} style={styled(photo)} u={u} />
          )
        ) : null}
        {e?.video && <OffthreadVideo src={url(e.video)} style={cover} />}
        {archive && (
          <>
            <div
              style={{
                position: 'absolute',
                top: 32,
                left: 32,
                fontSize: 30,
                background: '#000a',
                padding: 16,
              }}
            >
              ARCHIVE / {c.id.slice(0, 8)} · 已归档
            </div>
            <div
              style={{
                position: 'absolute',
                top: (u / c.duration) * 100 + '%',
                width: '100%',
                height: 4,
                background: '#68ffe0',
                boxShadow: '0 0 50px cyan',
              }}
            />
          </>
        )}
        {!bg && (e || a?.text) && (
          <div
            style={{
              position: 'absolute',
              bottom: 0,
              left: 0,
              right: 0,
              padding: card ? 20 : '105px 78px 68px',
              transform: card || reduced ? 'none' : 'translateY(' + (1 - ease(u / 0.65)) * 22 + 'px)',
              background: 'linear-gradient(transparent,#0608135c 36%,#060813ed)',
              textShadow: '0 2px 10px #000',
            }}
          >
            {e && (
              <div
                style={{
                  fontSize: card ? 22 : 32,
                  letterSpacing: 5,
                  color: e.sentiment.includes('利空') ? '#83eece' : '#ffe5bb',
                }}
              >
                {e.date}
              </div>
            )}
            <strong style={{ fontSize: card ? 32 : 60 }}>{e?.title ?? a?.text}</strong>
            {e && (
              <div style={{ fontSize: card ? 20 : 32 }}>
                {[e.subtitle, e.description, photo && e.styles[photo]?.caption].filter(Boolean).join(' · ')}
              </div>
            )}
          </div>
        )}
      </div>
    </AbsoluteFill>
  )
}
export function Caption({ c, u, date }: { c: Clip; u: number; date: string }) {
  const tr = motion(c, u),
    text =
      c.mode === '日期'
        ? date
        : c.mode === '打字机'
          ? c.text.slice(0, Math.ceil(c.text.length * clamp((u * 1.5) / c.duration)))
          : c.mode === '数字滚动'
            ? c.text.replace(/\d+/g, (v) => String(Math.round(+v * ease(u / c.duration))))
            : c.text
  return (
    <div
      style={{
        position: 'absolute',
        left: c.x + '%',
        top: c.y + '%',
        width: '92%',
        transform:
          'translate(-50%,-50%) rotate(' + c.rotation + 'deg) scale(' + c.scale + ') ' + tr.transform,
        opacity: tr.opacity * c.opacity,
        fontFamily: c.font || undefined,
        fontSize: c.size * (c.mode === '大标题' ? 1.85 : 1),
        textAlign: c.align,
        fontWeight: 600,
        lineHeight: c.line,
        letterSpacing: c.spacing,
        color: c.mode === '金融终端' ? '#6dffe0' : c.color,
        WebkitTextStroke: c.stroke + 'px black',
        textShadow: '0 3px ' + (c.shadow || 12) + 'px ' + (c.mode === '情绪化' ? '#ffac58' : '#000'),
        whiteSpace: 'pre-wrap',
      }}
    >
      {c.mode === '人生档案' ? date + '  /  ' : ''}
      {text}
    </div>
  )
}
export function Fx({
  mode,
  u,
  color = '#ffb868',
  n = 42,
  speed = 1,
  seed = 71,
  alpha = 1,
}: {
  mode: string
  u: number
  color?: string
  n?: number
  speed?: number
  seed?: number
  alpha?: number
}) {
  const r = random(seed),
    t = u * speed,
    f = t % 1
  if (['环境粒子', '能量粒子', '粒子爆发', '电影颗粒', '金融数据流'].includes(mode))
    return (
      <svg
        width="100%"
        height="100%"
        viewBox="0 0 1600 900"
        preserveAspectRatio="none"
        style={{ position: 'absolute', inset: 0, opacity: alpha }}
      >
        {Array.from({ length: n }, (_, i) => {
          let x = r() * 1600,
            y = (r() * 900 + 900 - ((t * (10 + r() * 45)) % 900)) % 900,
            rad = 0.7 + r() ** 4 * 3.4
          if (mode === '粒子爆发') {
            x = 1100 + (x - 800) * f
            y = 360 + (y - 450) * f
            rad *= 1 - f
          }
          if (mode === '金融数据流')
            return (
              <text key={i} x={x} y={y} fontSize="20" fill={color} opacity={0.17}>
                {Math.floor(r() * 9000 + t)}
              </text>
            )
          return (
            <g key={i} opacity={0.28 + 0.6 * r()}>
              <circle cx={x} cy={y} r={rad} fill={color} />
              {rad > 2 && <circle cx={x} cy={y} r={rad * 2.5} opacity=".17" fill={color} />}
            </g>
          )
        })}
      </svg>
    )
  const style: CSSProperties =
    mode === '黑场转场'
      ? { background: 'black', opacity: Math.sin(f * Math.PI) }
      : mode === '暗角'
        ? { boxShadow: 'inset 0 0 220px #000' }
        : mode === '光线扫描'
          ? {
              background:
                'linear-gradient(transparent ' +
                (f * 110 - 10) +
                '%,' +
                color +
                '66 ' +
                f * 110 +
                '%,transparent ' +
                (f * 110 + 2) +
                '%)',
            }
          : mode === '光束穿透'
            ? { background: 'linear-gradient(115deg,transparent 40%,' + color + '33,transparent 56%)' }
            : mode === '波纹扩散'
              ? {
                  border: '6px solid ' + color,
                  borderRadius: '50%',
                  transform: 'scale(' + f + ')',
                  opacity: 1 - f,
                }
              : mode === '故障艺术'
                ? {
                    background: 'repeating-linear-gradient(#0000 0px 15px,' + color + '30 16px 18px)',
                    transform: 'translateY(' + Math.sin(t * 9) * 8 + 'px)',
                  }
                : mode === '局部辉光'
                  ? { background: 'radial-gradient(circle at 72% 48%,' + color + '55,transparent 42%)' }
                  : {}
  return <AbsoluteFill style={{ ...style, opacity: Number(style.opacity ?? 1) * alpha }} />
}
export function AudioController({ p, m, url }: { p: Project; m: TimelineMapping; url: MediaUrl }) {
  const { fps } = useVideoConfig(),
    hidden = p.settings.hidden
  const audio = (key: string, asset: string | undefined, start: number, len: number, c?: Clip) =>
    asset ? (
      <Sequence
        key={key}
        from={Math.round(start * fps)}
        durationInFrames={Math.max(1, Math.round(len * fps))}
      >
        <Audio
          src={url(asset)}
          trimBefore={Math.round((c?.offset ?? 0) * fps)}
          loop={c?.loop}
          volume={(f) => {
            const u = f / fps,
              t = start + u,
              duck =
                c?.kind === '音乐' &&
                c.duck &&
                p.events.some(
                  (e) => t >= m.starts[e.id] && t < m.starts[e.id] + e.duration && (e.pause || e.music),
                )
            return (
              (c?.volume ?? 0.78) *
              Math.min(1, c?.fadeIn ? u / c.fadeIn : 1, c?.fadeOut ? clamp((len - u) / c.fadeOut) : 1) *
              (duck ? 0.4 : 1)
            )
          }}
        />
      </Sequence>
    ) : null
  return (
    <>
      {p.clips.map((c) =>
        ['音乐', '音效'].includes(c.kind) && !hidden.includes(c.kind)
          ? audio(c.id, c.asset, m.starts[c.id], c.duration, c)
          : null,
      )}
      {!hidden.includes('事件') &&
        p.events.map((e) => (
          <div key={e.id}>
            {!hidden.includes('音乐') && audio(e.id + 'm', e.music, m.starts[e.id], e.duration)}
            {!hidden.includes('音效') && audio(e.id + 's', e.sound, m.starts[e.id], e.duration)}
          </div>
        ))}
    </>
  )
}
