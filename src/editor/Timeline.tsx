import { eventLabel } from '../stories'
import { ask } from './ask'
import { useRef, useState } from 'react'
import {
  ChartCandlestick,
  Flag,
  Image,
  Film,
  Type,
  Camera,
  Sparkles,
  Music2,
  AudioLines,
  Volume2,
  VolumeX,
  LockKeyhole,
  LockKeyholeOpen,
  Eye,
  EyeOff,
  Magnet,
  Scissors,
  Copy,
  Trash2,
  Diamond,
  AlignStartVertical,
  ZoomIn,
  ZoomOut,
  Maximize,
  Layers,
} from 'lucide-react'
import { message } from 'antd'
import { use, select, update, state, remove } from '../store'
import { type TimelineMapping, clamp } from '../engine'
import { file, tracks, uid } from '../model'
import { Icon, clock, hue } from './controls'
const icons = [ChartCandlestick, Flag, Image, Film, Type, Camera, Sparkles, Music2, AudioLines]
const colors = ['', '#ffb95d', '#59a3ff', '#61a4ed', '#bc93ff', '#5bb5dc', '#ff84ca', '#39d9bb', '#65c8ea']
export function Timeline({ m, jump }: { m: TimelineMapping; jump: (sec: number) => void }) {
  const p = use((s) => s.p),
    sel = use((s) => s.sel),
    frame = use((s) => s.frame),
    [zoom, z] = useState(1),
    [snap, toggle] = useState(true)
  const ruler = useRef<HTMLDivElement>(null),
    scroll = useRef<HTMLDivElement>(null),
    t = frame / p.video.fps,
    D = m.duration,
    beats = p.settings.beats
  const pct = (n: number) => (n / D) * 100 + '%',
    locked = (kind: string) => p.settings.locked.includes(kind)
  const seek = (e: React.PointerEvent) => {
    const box = ruler.current!.getBoundingClientRect(),
      go = (x: number) => jump(clamp((x - box.left) / box.width) * D)
    go(e.clientX)
    window.onpointermove = (e) => go(e.clientX)
    window.onpointerup = () => {
      window.onpointermove = window.onpointerup = null
    }
  }
  const clips = p.clips.filter((c) => sel.includes(c.id) && !locked(c.kind))
  const split = () =>
    update((d) => {
      for (const c of clips) {
        const start = m.starts[c.id],
          len = t - start
        if (len <= 0 || len >= c.duration) continue
        d.clips.find((i) => i.id === c.id)!.duration = len
        d.clips.push({
          ...c,
          id: uid(),
          start: t,
          duration: c.duration - len,
          offset: c.offset + len,
          bind: undefined,
          date: undefined,
        })
      }
    })
  function drag(e: React.PointerEvent<HTMLDivElement>, id: string, kind: string) {
    if (locked(kind)) return
    e.stopPropagation()
    const multi = e.ctrlKey || e.shiftKey
    if (!sel.includes(id) || multi) select(id, multi)
    const el = e.currentTarget,
      x = e.clientX,
      box = ruler.current!.getBoundingClientRect(),
      start = m.starts[id],
      len = m.durations[id],
      end = start + len
    const mode = (e.target as HTMLElement).dataset.handle
    const snapTo = (n: number) => {
      const hit = [
        t,
        ...beats,
        ...Object.entries(m.starts)
          .filter(([k]) => k !== id)
          .map(([, v]) => v),
      ].find((v) => Math.abs(v - n) < (D / box.width) * 7)
      return snap && hit !== undefined ? hit : n
    }
    let delta = 0
    window.onpointermove = (ev) => {
      const dx = ((ev.clientX - x) / box.width) * D
      if (Math.abs(ev.clientX - x) < 3) return
      delta =
        mode === 'right'
          ? clamp(snapTo(end + dx) - end, 0.1 - len, D - end)
          : clamp(snapTo(start + dx) - start, -start, mode ? len - 0.1 : D - end)
      if (mode) el.style.width = pct(len + (mode === 'left' ? -delta : delta))
      if (mode !== 'right') el.style.left = pct(start + delta)
    }
    window.onpointerup = () => {
      window.onpointermove = window.onpointerup = null
      el.style.left = pct(start)
      el.style.width = pct(len)
      if (!delta) {
        if (!multi) {
          select(id)
          jump(start + Math.min(0.6, len / 2))
        }
        return
      }
      update((d) => {
        const event = d.events.find((i) => i.id === id),
          s = d.segments.find((i) => i.id === id)
        if (s) {
          if (mode)
            s.duration = Math.max(0.1, (s.duration * (len + (mode === 'left' ? -delta : delta))) / len)
          else message.info('走势按故事日期排列，拖动边缘调整时长')
          return
        }
        if (event) {
          if (mode) event.duration = Math.max(0.1, len + (mode === 'left' ? -delta : delta))
          else {
            const date = m.at(start + delta).date
            if (
              snap &&
              beats.some((b) => Math.abs(b - start - delta) < 0.001) &&
              p.events.some(
                (i) => (i.date < event.date && i.date > date) || (i.date > event.date && i.date < date),
              )
            )
              message.warning('吸附会改变事件先后顺序，已取消')
            else if (confirm('将事件日期改为 ' + date + '？')) event.date = date
          }
          return
        }
        for (const c of d.clips.filter(
          (c) => !locked(c.kind) && (mode ? c.id === id : state().sel.includes(c.id)),
        )) {
          if (mode !== 'right') {
            c.start = Math.max(0, m.starts[c.id] + delta)
            delete c.bind
            delete c.date
          }
          if (mode === 'right') c.duration += delta
          if (mode === 'left') {
            c.duration -= delta
            c.offset = Math.max(0, c.offset + delta)
          }
        }
      })
    }
  }
  const step = [1, 2, 5, 10, 15, 30, 60, 120, 300, 600].find((v) => D / v < 13 * zoom) ?? 600
  const change = (k: 'locked' | 'hidden', name: string) =>
    update((d) => {
      const a = d.settings[k]
      d.settings[k] = a.includes(name) ? a.filter((n) => n !== name) : [...a, name]
    })
  const mark = () =>
    update((d) => {
      d.settings.beats = [...beats, t].sort((a, b) => a - b)
    })
  return (
    <div className="timeline">
      <div className="tools row">
        <strong>时间轴</strong>
        <i />
        <Icon
          title="分割片段"
          action={split}
          disabled={!clips.some((c) => m.starts[c.id] < t && m.starts[c.id] + c.duration > t)}
        >
          <Scissors />
        </Icon>
        <Icon
          title="复制片段"
          disabled={!clips.length}
          action={() =>
            update((d) => {
              for (const c of clips)
                d.clips.push({
                  ...c,
                  id: uid(),
                  bind: undefined,
                  date: undefined,
                  start: Math.min(m.end - c.duration, m.starts[c.id] + c.duration),
                })
            })
          }
        >
          <Copy />
        </Icon>
        <Icon
          title="删除"
          disabled={
            !sel.length ||
            !sel.every(
              (id) =>
                p.clips.some((c) => c.id === id && !locked(c.kind)) ||
                p.events.some((e) => e.id === id && !locked('事件')) ||
                p.segments.some((s) => s.id === id && !locked('走势')),
            )
          }
          action={remove}
        >
          <Trash2 />
        </Icon>
        <i />
        <Icon title="吸附到节拍与边缘" active={snap} action={() => toggle(!snap)}>
          <Magnet />
        </Icon>
        <Icon title="添加节拍点，双击标记移除" action={mark}>
          <Diamond />
        </Icon>
        <Icon
          title="将所选片段对齐播放头"
          disabled={!clips.length}
          action={() =>
            update((d) => {
              for (const c of d.clips)
                if (clips.some((a) => a.id === c.id)) {
                  c.start = t
                  delete c.date
                  delete c.bind
                }
            })
          }
        >
          <AlignStartVertical />
        </Icon>
        <div className="grow" />
        <Icon title="缩小时间轴" action={() => z(Math.max(1, zoom - 0.5))}>
          <ZoomOut />
        </Icon>
        <input value={zoom} min={1} max={8} step={0.1} type="range" onChange={(e) => z(+e.target.value)} />
        <Icon title="放大时间轴" action={() => z(Math.min(8, zoom + 0.5))}>
          <ZoomIn />
        </Icon>
        <Icon title="适应时间轴" action={() => z(1)}>
          <Maximize />
        </Icon>
      </div>
      <div className="scroll" ref={scroll}>
        <div className="sequence" style={{ width: 'calc(154px + (100% - 166px) * ' + zoom + ')' }}>
          <div className="track ruler">
            <div className="trackLabel">
              <Layers />
              轨道
            </div>
            <div className="lane" ref={ruler} onPointerDown={seek}>
              {Array.from({ length: Math.floor(D / step) + 1 }, (_, i) => (
                <span key={i} style={{ left: pct(i * step) }}>
                  {clock(i * step)}
                </span>
              ))}
              {beats.map((b, i) => (
                <b
                  title="右键修改时间，双击删除节拍"
                  onContextMenu={async (e) => {
                    e.preventDefault()
                    const value = await ask('节拍时间（秒）', String(b))
                    if (value && Number.isFinite(+value) && +value >= 0 && +value <= D)
                      update((p) => {
                        p.settings.beats[i] = +value
                        p.settings.beats.sort((a, b) => a - b)
                      })
                  }}
                  onDoubleClick={() =>
                    update((d) => {
                      d.settings.beats.splice(i, 1)
                    })
                  }
                  key={i}
                  style={{ left: pct(b) }}
                >
                  ◆
                </b>
              ))}
              <div className="head" style={{ left: pct(t) }} />
            </div>
          </div>
          {p.settings.order.map((name) => {
            const k = tracks.indexOf(name),
              Glyph = icons[k],
              hide = p.settings.hidden.includes(name),
              audio = k >= 7
            const items =
              k === 0
                ? m.list
                : k === 1
                  ? p.events
                  : [
                      ...p.clips.filter((c) => c.kind === name),
                      ...p.events.filter((e) =>
                        k === 2
                          ? e.images.length
                          : k === 3
                            ? e.video
                            : k === 7
                              ? e.music
                              : k === 8
                                ? e.sound
                                : false,
                      ),
                    ]
            return (
              <div key={name} className="track">
                <div
                  className="trackLabel"
                  draggable
                  onDragStart={(e) => e.dataTransfer.setData('track', name)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    const n = e.dataTransfer.getData('track') as typeof name
                    if (!tracks.includes(n)) return
                    update((d) => {
                      const arr = d.settings.order
                      arr.splice(arr.indexOf(n), 1)
                      arr.splice(arr.indexOf(name), 0, n)
                    })
                  }}
                >
                  <Glyph style={{ color: colors[k] || '#39dfbc' }} />
                  <span className="grow">
                    {
                      ['K 线走势', eventLabel(p), '图片', '视频', '字幕', '镜头', '特效', '背景音乐', '音效'][
                        k
                      ]
                    }
                  </span>
                  <Icon title={locked(name) ? '解锁' : '锁定'} action={() => change('locked', name)}>
                    {locked(name) ? <LockKeyhole /> : <LockKeyholeOpen />}
                  </Icon>
                  <Icon title={audio ? '静音切换' : '可见性'} action={() => change('hidden', name)}>
                    {audio ? hide ? <VolumeX /> : <Volume2 /> : hide ? <EyeOff /> : <Eye />}
                  </Icon>
                </div>
                <div className="lane" onPointerDown={seek} style={{ opacity: hide ? 0.35 : 1 }}>
                  {items.map((a) => {
                    const asset =
                      'asset' in a
                        ? p.assets.find((i) => i.id === a.asset)
                        : 'images' in a
                          ? p.assets.find((i) => i.id === a.images[0])
                          : undefined
                    const linked = 'images' in a && k !== 1
                    const color =
                      'trend' in a
                        ? hue(a.mode === '涨跌幅' ? a.change : a.target - m.at(m.starts[a.id]).price)
                        : colors[k]
                    return (
                      <div
                        key={a.id}
                        title={'title' in a ? a.title : a.name}
                        onPointerDown={(e) => {
                          if (linked) {
                            e.stopPropagation()
                            select(a.id)
                            jump(m.starts[a.id] + 0.4)
                          } else drag(e, a.id, name)
                        }}
                        className={'block ' + (sel.includes(a.id) ? 'selected' : '')}
                        style={{
                          left: pct(m.starts[a.id]),
                          width: pct(m.durations[a.id]),
                          color,
                          borderColor: color + '88',
                          background: color + '28',
                        }}
                      >
                        {asset?.wave.length ? (
                          <svg className="wave" preserveAspectRatio="none" viewBox="0 0 900 40">
                            <path
                              stroke={color}
                              strokeWidth="1.3"
                              d={Array.from({ length: 600 }, (_, j) => {
                                const v = asset.wave[Math.floor((j / 600) * asset.wave.length)] * 22
                                return 'M' + 1.5 * j + ' ' + (20 - v) + 'v' + 2 * v
                              }).join('')}
                            />
                          </svg>
                        ) : linked && k === 2 ? (
                          <div className="strip">
                            {a.images.map((id) => (
                              <img
                                key={id}
                                src={
                                  'lk-media://local/api/media/' +
                                  p.id +
                                  '/' +
                                  file(p.assets.find((i) => i.id === id)!) +
                                  '?thumb=1'
                                }
                              />
                            ))}
                          </div>
                        ) : asset?.type === '图片' && k !== 1 ? (
                          <img src={'lk-media://local/api/media/' + p.id + '/' + file(asset)} />
                        ) : null}
                        <span>
                          {linked && k === 2
                            ? ''
                            : 'title' in a
                              ? a.title
                              : 'text' in a && a.kind === '字幕'
                                ? a.text
                                : a.name}
                        </span>
                        {!linked && (
                          <>
                            <div data-handle="left" />
                            <div data-handle="right" />
                          </>
                        )}
                      </div>
                    )
                  })}
                </div>
              </div>
            )
          })}
          <div className="needle" style={{ left: 'calc(154px + (100% - 154px) * ' + t / D + ')' }} />
        </div>
      </div>
    </div>
  )
}
