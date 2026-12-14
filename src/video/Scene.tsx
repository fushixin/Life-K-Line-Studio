import { resolveShot } from '../engine/camera'
import { Atmosphere, cinematic } from './Atmosphere'
import { stories, recap } from '../stories'
import { StoryEnd } from './StoryEnd'
import { useEffect, useMemo, useState } from 'react'
import {
  AbsoluteFill,
  Img,
  OffthreadVideo,
  Sequence,
  useVideoConfig,
  useCurrentFrame,
  delayRender,
  continueRender,
  cancelRender,
} from 'remotion'
import '@fontsource/noto-sans-sc/400.css'
import { type Project, file, moods, themes } from '../model'
import { cues } from '../engine/triggers'
import { plan, age, clamp, day } from '../engine'
import { ease, KlineChart } from './Chart'
import { AudioController, Caption, Memory, Fx, center, cover, motion } from './Layers'
export type Props = { p: Project; base: string; light?: boolean; particles?: number }
function FontGate({ p }: { p: Project }) {
  const [gate] = useState(() => delayRender('加载中文字体'))
  useEffect(() => {
    let disposed = false
    const text = JSON.stringify(p).replace(/[^\u3400-\u9fff]/g, '')
    Promise.all(
      [...new Set([p.settings.font, ...p.clips.map((c) => c.font).filter(Boolean)])].map(async (font) => {
        const query = '32px "' + font + '"'
        await document.fonts.load(
          query,
          text +
            stories[p.settings.story].end +
            stories[p.settings.story].dates[2] +
            '年月日天岁历史人生已归档模拟指数最高最大回撤峰值最终值',
        )
        if (!document.fonts.check(query, '人生')) throw Error('字体不可用 ' + font)
      }),
    ).then(() => {
      if (!disposed) continueRender(gate)
    }, cancelRender)
    return () => {
      disposed = true
      continueRender(gate)
    }
  }, [p, gate])
  return null
}
export function LifeKlineComposition({ p, base, light, particles = 500 }: Props) {
  const frame = useCurrentFrame(),
    { width, height, fps } = useVideoConfig(),
    t = frame / fps
  const m = useMemo(() => plan(p), [p]),
    s = p.settings,
    a = m.at(t),
    wide = width > height,
    w = wide ? 1600 : 900,
    h = (w * height) / width
  const elapsed = useMemo(() => cues(p, m), [m, p])
  const url = (id?: string) => base + '/api/media/' + p.id + '/' + file(p.assets.find((i) => i.id === id)!)
  const hidden = s.hidden,
    active = (c: { id: string; duration: number }) => m.starts[c.id] <= t && m.starts[c.id] + c.duration > t
  const events = hidden.includes('事件')
      ? []
      : p.events.filter(active).map((e) => ({
          ...e,
          images: hidden.includes('图片') ? [] : e.images,
          video: hidden.includes('视频') ? undefined : e.video,
        })),
    clips = p.clips.filter((c) => active(c) && !hidden.includes(c.kind)),
    event = events.at(-1),
    cam = hidden.includes('镜头') ? undefined : clips.filter((c) => c.kind === '镜头').at(-1)
  const mood = event?.emotion ?? a.s.emotion,
    theme = themes.indexOf(s.theme),
    tint =
      a.s.tint ??
      [
        '#ffa973',
        '#aaccff',
        '#ff7132',
        '#ffc259',
        '#ff8599',
        '#50618c',
        '#305083',
        '#1f2a55',
        '#344379',
        '#34435a',
        '#f5dabe',
        '#ffad62',
        '#ffcd7e',
      ][moods.indexOf(mood)]
  const intro = t < m.intro,
    out = m.outro ? clamp((t - m.duration + m.outro) / m.outro) : 0,
    phase = intro ? t / m.intro : out
  const title = intro ? p.intro : p.outro,
    cinema = intro && title.template === '银幕序章',
    opening = cinema || (intro && s.story === '爱情'),
    review = title.template.includes('回顾'),
    online = title.template === '地球 Online',
    fx = !hidden.includes('特效'),
    boost = ['普通', '强化', '电影', '极致'].indexOf(s.intensity) + 1
  const activeFx = clips.filter((c) => c.kind === '特效' && elapsed(c, t) >= 0)
  const shot = resolveShot(
    m,
    t,
    s.reduced || hidden.includes('镜头'),
    cam,
    hidden.includes('镜头') ? undefined : event,
    activeFx.some((c) => c.mode === '屏幕震动'),
  )
  const view = shot.view
  const travel = s.reduced || hidden.includes('镜头') ? 0 : Math.sin(t * 0.21) * 0.9
  const bg = s.backdrop,
    accent =
      s.story !== '人生'
        ? stories[s.story].accent
        : ['#5ee1d2', '#ffd8ad', '#ffb043', '#81c7ff', '#83ffb1'][theme]
  const snaps = p.assets.filter((a) => a.type === '图片' && a.id !== bg).slice(0, 4)
  return (
    <AbsoluteFill style={{ backgroundColor: s.background, overflow: 'hidden' }}>
      <FontGate p={p} />
      <AudioController p={p} m={m} url={url} />
      <div
        style={{
          position: 'absolute',
          width: w,
          height: h,
          transformOrigin: 'top left',
          transform: 'scale(' + width / w + ')',
          color: 'white',
          fontFamily: '"' + s.font + '","Noto Sans SC",sans-serif',
        }}
      >
        {bg && (
          <Img
            src={url(bg)}
            style={{
              ...cover,
              position: 'absolute',
              filter:
                theme === 3
                  ? 'saturate(.4) hue-rotate(175deg)'
                  : theme === 1
                    ? 'sepia(.25)'
                    : theme === 2
                      ? 'saturate(1.35)'
                      : 'none',
              opacity: 0.88,
              transform: s.reduced
                ? 'none'
                : 'translate(' +
                  (travel - view.dx * 3.2) +
                  '%,' +
                  -view.dy * 3.8 +
                  '%) rotate(' +
                  -view.roll * 0.22 +
                  'deg) scale(' +
                  (1.13 +
                    (view.zoom - 1) * 0.12 +
                    view.depth * 0.42 +
                    (cinema ? 0.15 * (1 - ease(phase)) : 0)) +
                  ')',
            }}
          />
        )}
        <AbsoluteFill
          style={{
            background:
              'linear-gradient(90deg,' +
              s.background +
              'ee,transparent 85%),linear-gradient(0deg,' +
              s.background +
              ' 1%, transparent 57%,' +
              s.background +
              '9a),radial-gradient(ellipse at 72% 46%,' +
              tint +
              '30,transparent 68%)',
          }}
        />
        {events
          .filter((e) => e.display === '背景融合')
          .map((e) => (
            <Memory view={view} reduced={s.reduced} key={e.id} c={e} u={t - m.starts[e.id]} url={url} />
          ))}
        {fx && (
          <Fx
            mode="环境粒子"
            u={s.reduced ? 0 : t}
            color={theme ? tint : '#ffd6a0'}
            n={Math.min(particles, light ? 20 : 22 * boost)}
            alpha={0.72}
          />
        )}
        {!hidden.includes('走势') && (!opening || phase > 0.76) && (
          <AbsoluteFill style={{ opacity: opening ? ease((phase - 0.76) / 0.24) : 1 }}>
            <KlineChart p={p} m={m} t={t} w={w} h={h} view={view} at={shot.at} event={event} out={out} />
          </AbsoluteFill>
        )}
        {fx && (
          <>
            {theme !== 0 && (
              <Fx
                mode={['', '电影颗粒', '光束穿透', '暗角', '金融数据流'][theme]}
                u={s.reduced ? 0 : t}
                color={accent}
                alpha={0.46}
              />
            )}
            {[
              a.s.effect,
              event?.effect,
              theme === 2 && a.change > 0 && !activeFx.length ? '粒子爆发' : '',
            ].map((v, i) =>
              v && !cinematic(v) ? (
                <Fx
                  key={i}
                  mode={v}
                  u={s.reduced ? 0 : Math.max(0, t - (m.starts[i === 1 && event ? event.id : a.s.id] ?? 0))}
                  color={tint}
                />
              ) : null,
            )}
            {activeFx
              .filter((c) => !cinematic(c.mode))
              .map((c) => (
                <Fx
                  key={c.id}
                  mode={c.mode}
                  u={s.reduced ? 0 : elapsed(c, t)}
                  color={c.color}
                  n={Math.min(particles, light ? Math.min(30, c.count) : c.count)}
                  seed={c.seed}
                  speed={c.speed}
                  alpha={clamp(motion(c, t - m.starts[c.id]).opacity * c.opacity * c.intensity)}
                />
              ))}
          </>
        )}
        {theme === 4 && !opening && (
          <div
            style={{
              position: 'absolute',
              left: '4%',
              top: '19%',
              fontFamily: 'monospace',
              color: accent,
              fontSize: 24,
            }}
          >
            ▰▰▰ XP / {a.s.name} · {event ? '成就解锁  ' + event.title : s.subtitle}
          </div>
        )}
        {events
          .filter((e) => e.display !== '背景融合')
          .map((e) => (
            <Sequence key={e.id} from={Math.round(m.starts[e.id] * fps)}>
              <Memory view={view} reduced={s.reduced} c={e} u={t - m.starts[e.id]} url={url} />
            </Sequence>
          ))}
        {fx &&
          activeFx
            .filter((c) => cinematic(c.mode))
            .map((c) => (
              <Atmosphere
                key={c.id}
                mode={c.mode}
                w={w}
                h={h}
                u={elapsed(c, t)}
                length={c.trigger === '指定时间' ? c.duration : 1}
                speed={c.speed}
                seed={c.seed}
                color={c.color}
                x={c.x}
                y={c.y}
                n={Math.min(particles, light ? Math.min(c.count, 24) : c.count)}
                reduced={s.reduced}
                alpha={clamp((motion(c, t - m.starts[c.id]).opacity * c.opacity * c.intensity * boost) / 3)}
              />
            ))}
        {fx &&
          [a.s, event].map((e, i) =>
            e && cinematic(e.effect) ? (
              <Atmosphere
                key={e.id}
                mode={e.effect}
                w={w}
                h={h}
                u={Math.max(0, t - m.starts[e.id])}
                length={m.durations[e.id]}
                color={tint}
                n={Math.min(particles, light ? 22 : 72)}
                reduced={s.reduced}
                alpha={clamp(Math.min(t - m.starts[e.id], m.starts[e.id] + m.durations[e.id] - t) * 3) * 0.82}
                seed={324 + i}
              />
            ) : null,
          )}
        {clips.map((c) => {
          const u = t - m.starts[c.id],
            tr = motion(c, u)
          if (c.kind === '图片')
            return <Memory view={view} reduced={s.reduced} key={c.id} c={c} u={u} url={url} />
          if (c.kind === '视频')
            return (
              <Sequence key={c.id} from={Math.round(m.starts[c.id] * fps)}>
                <OffthreadVideo
                  src={url(c.asset)}
                  trimBefore={Math.round(c.offset * fps)}
                  volume={c.volume}
                  style={{
                    ...cover,
                    position: 'absolute',
                    left: c.x - 50 + '%',
                    top: c.y - 50 + '%',
                    opacity: c.opacity * tr.opacity,
                    transform: tr.transform + ' rotate(' + c.rotation + 'deg) scale(' + c.scale + ')',
                  }}
                />
              </Sequence>
            )
          if (c.kind === '字幕') return <Caption key={c.id} c={c} u={u} date={a.date} />
          return null
        })}
        {out > 0 && title.template === recap && <StoryEnd p={p} m={m} w={w} h={h} phase={out} />}
        {cinema && (
          <AbsoluteFill
            style={{
              ...center,
              background: 'radial-gradient(ellipse at 64% 44%,#08091815,#020512ba)',
              opacity: ease((1 - phase) * 5),
            }}
          >
            {[0, 1].map((i) => (
              <div
                key={i}
                style={{
                  position: 'absolute',
                  left: 0,
                  right: 0,
                  [i ? 'bottom' : 'top']: 0,
                  height: h * 0.112 * (s.reduced ? 1 : 1 - ease((phase - 0.68) * 3.3)),
                  background: '#04060b',
                }}
              />
            ))}
            <div style={{ fontSize: 23, letterSpacing: 8, color: accent, opacity: ease(phase * 5) }}>
              {s.subtitle}
            </div>
            <div
              style={{
                fontSize: Math.max(
                  28,
                  Math.min(wide ? 104 : 74, (w * 0.84) / Math.max(1, s.title.length) - 11),
                ),
                overflowWrap: 'anywhere',
                maxWidth: '92%',
                fontWeight: 700,
                textShadow: '0 6px 28px #000b',
                lineHeight: 1.35,
                margin: '25px 0',
                opacity: ease(phase * 4),
                letterSpacing: s.reduced ? 5 : 3 + 8 * ease(phase),
                transform: s.reduced ? 'none' : 'translateY(' + (1 - ease(phase * 2.6)) * 32 + 'px)',
              }}
            >
              {s.title}
            </div>
            <div
              style={{
                height: 2,
                width: w * 0.36 * (s.reduced ? 1 : ease(phase * 2.6)),
                background: 'linear-gradient(90deg,transparent,' + accent + ',transparent)',
              }}
            />
            <div
              style={{
                fontSize: 29,
                letterSpacing: 5,
                marginTop: 32,
                opacity: ease((phase - 0.16) * 4),
                textShadow: '0 2px 12px #000',
              }}
            >
              {title.text}
            </div>
          </AbsoluteFill>
        )}
        {((intro && !cinema) || (out > 0 && title.template !== recap)) && (
          <AbsoluteFill
            style={{
              ...center,
              background: 'linear-gradient(0deg,#010810da,#03071593)',
              opacity: intro ? ease((1 - phase) * 6) : ease(phase * 4),
            }}
          >
            {(review || !intro) && (
              <div style={{ display: 'flex', gap: 24, marginBottom: 42 }}>
                {snaps.map((a, i) => (
                  <Img
                    key={a.id}
                    src={url(a.id)}
                    style={{
                      width: w * 0.18,
                      height: h * 0.18,
                      objectFit: 'cover',
                      opacity: ease(phase * 6 - i * 0.6),
                      transform: 'rotate(' + (i % 2 ? 4 : -4) + 'deg)',
                      border: '5px solid #fff9',
                    }}
                  />
                ))}
              </div>
            )}
            <div style={{ letterSpacing: 9, fontSize: 28, color: accent }}>
              {online
                ? 'EARTH ONLINE · LV.' + age(p.life.birth, p.life.end)
                : intro
                  ? s.subtitle
                  : title.template}
            </div>
            <div
              style={{
                fontSize: Math.max(
                  30,
                  Math.min(
                    wide ? 92 : 72,
                    (w * 0.84) / Math.max(1, (intro ? s.title : title.text).length) - 8,
                  ),
                ),
                maxWidth: w * 0.84,
                overflowWrap: 'anywhere',
                fontWeight: 700,
                letterSpacing: 8,
                margin: '22px 0',
                opacity: intro ? ease(phase * 5) : 1,
                transform: 'scale(' + (s.reduced ? 1 : 1.08 - ease(phase) * 0.08) + ')',
                textShadow: '0 4px 55px ' + accent + '70',
              }}
            >
              {intro ? s.title : title.text}
            </div>
            {intro && (
              <div style={{ width: w * 0.41, height: 4, margin: '22px 0', background: '#fff2' }}>
                <div
                  style={{
                    height: 4,
                    width: phase * 100 + '%',
                    background: accent,
                    boxShadow: '0 0 32px ' + accent,
                  }}
                />
              </div>
            )}
            <div style={{ fontSize: 28, letterSpacing: 5 }}>
              {intro
                ? online
                  ? '累计在线 ' + (day(p.life.end) - day(p.life.start)) + ' 天 · ' + title.text
                  : review
                    ? p.life.start + ' — ' + p.life.end
                    : title.text
                : s.author}
            </div>
          </AbsoluteFill>
        )}
      </div>
    </AbsoluteFill>
  )
}
