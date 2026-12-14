import { defaultKeys, interpolateKeys } from '../engine/camera'
import { curves, type CameraPoint } from '../model'
import { eventTypes } from '../stories'
import { useState } from 'react'
import { RefreshCw, Trash2, ArrowUp, Plus } from 'lucide-react'
import { use, set, update, state, remove, run } from '../store'
import {
  photoStyle,
  triggers,
  moods,
  trends,
  effects,
  modes,
  cameras,
  captions,
  filters,
  entrances,
  exits,
  references,
  type Project,
  type TrendSegment,
  type LifeEvent,
  type Clip,
  type MediaAsset,
} from '../model'
import { type TimelineMapping } from '../engine'
import { Choice, Input, Field, fields, Icon, hue, Stepper } from './controls'
import { accept, importMedia, analyze, src } from './media'
function Candles({ s, m }: { s: TrendSegment; m: TimelineMapping }) {
  const data = m.candles.filter((c) => c.segment === s.id),
    [j, setJ] = useState(0),
    c = data[Math.min(j, data.length - 1)]
  if (!c) return null
  const f = fields(c, (p) => {
    const d = p.segments.find((i) => i.id === s.id)!
    return (d.overrides[c.date] ??= { ...c })
  })
  const max = Math.max(1, c.high * 1.12),
    min = Math.max(0, c.low * 0.9),
    y = (v: number) => 130 - (120 * (v - min)) / (max - min)
  function drag(k: 'high' | 'low', e: React.PointerEvent<SVGCircleElement>) {
    const box = e.currentTarget.ownerSVGElement!.getBoundingClientRect()
    window.onpointerup = (ev) => {
      const value = min + ((130 - ((ev.clientY - box.top) / box.height) * 140) * (max - min)) / 120
      f.change(
        k,
        k === 'high' ? Math.max(value, c.open, c.close) : Math.max(0, Math.min(value, c.open, c.close)),
      )
      window.onpointerup = null
    }
  }
  return (
    <details>
      <summary>单根 K 线调整</summary>
      <Choice
        v={c.date}
        options={data.map((v) => v.date)}
        on={(d) => setJ(data.findIndex((x) => x.date === d))}
      />
      <svg width="100%" height="140" viewBox="0 0 200 140">
        <path d={'M100 ' + y(c.high) + ' V' + y(c.low)} stroke="white" />
        <rect
          x="85"
          width="30"
          y={y(Math.max(c.open, c.close))}
          height={Math.max(1, Math.abs(y(c.open) - y(c.close)))}
          fill={hue(c.close - c.open)}
        />
        {(['high', 'low'] as const).map((k) => (
          <circle
            key={k}
            cx={100}
            cy={y(c[k])}
            r={6}
            fill="#31e5c0"
            cursor="ns-resize"
            onPointerDown={(e) => drag(k, e)}
          />
        ))}
      </svg>
      <div className="pair">
        {['open', 'close', 'high', 'low', 'volume'].map((k, i) =>
          f.input(k, ['开盘', '收盘', '最高', '最低', '模拟量'][i]),
        )}
      </div>
      {f.toggle('locked', '重新生成时锁定')}
      <button
        className="btn wide"
        onClick={() =>
          update((p) => {
            delete p.segments.find((i) => i.id === s.id)!.overrides[c.date]
          })
        }
      >
        恢复自动值
      </button>
    </details>
  )
}
function Stage({ s, m }: { s: TrendSegment; m: TimelineMapping | null }) {
  const find = (p: Project) => p.segments.find((i) => i.id === s.id)!,
    f = fields(s, find)
  const candles = m?.candles.filter((c) => c.segment === s.id),
    end = candles?.at(-1)?.close,
    start = candles?.[0]?.open
  return (
    <>
      {f.input('name', '阶段名称')}
      <div className="pair dates">
        {f.input('start', '开始日期', 'date')}
        {f.input('end', '结束日期', 'date')}
      </div>
      <hr />
      {f.pick('trend', '走势类型', trends)}
      {s.trend === '自定义走势' && (
        <Field label="中间偏移百分比（逗号分隔）">
          <input
            defaultValue={s.points.join(',')}
            onBlur={(e) =>
              f.change('points', e.target.value.split(/[,，]/).map(Number).filter(Number.isFinite))
            }
          />
        </Field>
      )}
      <div className="line">
        <span>目标设置</span>
        <div className="switch">
          {['涨跌幅', '结束指数'].map((v) => (
            <button
              key={v}
              className={s.mode === v ? 'active' : ''}
              onClick={() =>
                update((p) => {
                  const a = find(p)
                  if (v === '结束指数') {
                    a.mode = v
                    a.target = end ?? a.target
                  } else {
                    a.mode = '涨跌幅'
                    if (end !== undefined && start) a.change = (end / start - 1) * 100
                  }
                })
              }
            >
              {v}
            </button>
          ))}
        </div>
      </div>
      <small>修改目标后，后续阶段将从新终值衔接</small>
      {s.mode === '涨跌幅' ? (
        <div className="bigNumber" style={{ color: hue(s.change) }}>
          <span>{s.change > 0 ? '+' : ''}</span>
          <Input type="number" min={-100} v={s.change} on={(v) => f.change('change', v)} />%
        </div>
      ) : (
        f.input('target', '目标结束指数')
      )}
      {f.slider('volatility', '波动幅度', 0, 40, 1, '%')}
      {f.slider('frequency', '波动频率', 1, 15, 0.5)}
      {f.slider('bounce', '反弹幅度', 0, 50, 1, '%')}
      <hr />
      <div className="line">
        <span>播放时长 (秒)</span>
        <Stepper n={s.duration} on={(v) => f.change('duration', v)} />
      </div>
      {m && <small>按目标时长折算后 {m.durations[s.id]?.toFixed(2)} 秒（含暂停）</small>}
      {f.pick('emotion', '情绪风格', moods)}
      <button
        className="btn wide regen"
        onClick={() =>
          update((p) => {
            const a = find(p)
            a.seed++
            for (const [d, v] of Object.entries(a.overrides)) if (!v.locked) delete a.overrides[d]
          })
        }
      >
        <RefreshCw />
        重新生成区间
      </button>
      <details>
        <summary>高级参数</summary>
        {f.input('description', '阶段描述')}
        {f.input('seed', '随机种子')}

        {f.input('density', '生成密度')}
        {f.input('speed', '播放速度')}
        {f.pick('effect', '阶段特效', ['', ...effects], ['关闭', ...effects])}
        <label className="toggle">
          限制回撤
          <input
            type="checkbox"
            checked={s.drawdown !== null}
            onChange={(e) => f.change('drawdown', e.target.checked ? 0.5 : null)}
          />
        </label>
        {s.drawdown !== null && f.slider('drawdown', '最大回撤', 0, 1, 0.01)}
        {f.input('tint', '背景色调', 'color')}
        <button className="btn" onClick={() => f.change('tint', undefined)}>
          自动色调
        </button>
      </details>
      {m && <Candles s={s} m={m} />}
    </>
  )
}
function transitions(f: ReturnType<typeof fields>) {
  return (
    <details>
      <summary>转场动画</summary>
      {f.pick('animationIn', '入场', entrances)}
      {f.pick('animationOut', '退场', exits)}
      <div className="pair">
        {f.input('fadeIn', '入场秒数')}
        {f.input('fadeOut', '退场秒数')}
      </div>
    </details>
  )
}
function EditPhoto({ id, e, p }: { id: string; e: LifeEvent; p: Project }) {
  const find = (d: Project) => d.events.find((i) => i.id === e.id)!
  const style = e.styles[id] ?? photoStyle.parse({})
  const f = fields(style, (d) => (find(d).styles[id] ??= photoStyle.parse({})))
  const index = e.images.indexOf(id)
  return (
    <details>
      <summary>
        {index + 1} · {p.assets.find((a) => a.id === id)?.name}
      </summary>
      <img
        style={{ width: '100%', maxHeight: 140, objectFit: 'contain' }}
        src={src(p.assets.find((a) => a.id === id)!)}
      />
      {f.input('caption', '图片说明')}
      {e.display !== '照片墙' && (
        <>
          <label className="toggle">
            单独指定停留秒数
            <input
              type="checkbox"
              checked={!!style.seconds}
              onChange={(v) =>
                f.change('seconds', v.target.checked ? e.duration / e.images.length : undefined)
              }
            />
          </label>
          {style.seconds && f.input('seconds', '秒数')}
        </>
      )}
      {f.pick('filter', '滤镜', filters)}
      {f.pick('fit', '裁剪方式', ['cover', 'contain'], ['填充', '完整显示'])}
      {f.slider('cropX', '裁剪中心 X', 0, 100)}
      {f.slider('cropY', '裁剪中心 Y', 0, 100)}
      {f.slider('rotation', '旋转', -180, 180)}
      {f.slider('scale', '缩放', 0.25, 3, 0.01)}
      {f.slider('opacity', '透明度', 0, 1, 0.01)}
      <button
        className="btn wide"
        disabled={index === 0}
        onClick={() =>
          update((d) => {
            const a = find(d).images
            a.splice(index - 1, 0, ...a.splice(index, 1))
          })
        }
      >
        照片前移
      </button>
    </details>
  )
}
function EventForm({ p, e }: { p: Project; e: LifeEvent }) {
  const find = (d: Project) => d.events.find((i) => i.id === e.id)!,
    f = fields(e, find),
    index = p.events.indexOf(e)
  const media = (k: string, t: string) => {
    const arr = p.assets.filter((a) => a.type === t)
    return f.pick(k, t, [undefined, ...arr.map((a) => a.id)], ['无', ...arr.map((a) => a.name)])
  }
  return (
    <>
      {f.input('title', '事件标题')}
      {f.input('date', '事件日期', 'date')}
      <Field label="重要等级">
        <Choice
          v={e.importance}
          options={['普通', '重要', '重大']}
          on={(x) =>
            update((d) =>
              Object.assign(find(d), {
                importance: x,
                pause: x === '重大',
                display: x === '重大' ? '全屏电影' : '悬浮回忆',
                camera: x === '普通' ? '自动跟随' : '缓慢推镜',
              }),
            )
          }
        />
      </Field>
      {f.pick('display', '回忆展示', modes)}
      {f.input('duration', '展示时长 (秒)')}
      {f.toggle('pause', '暂停 K 线')}
      <h4>回忆图片 · 按勾选顺序播放</h4>
      {p.assets
        .filter((i) => i.type === '图片')
        .map((i) => (
          <button
            key={i.id}
            className="item"
            onClick={() =>
              f.change(
                'images',
                e.images.includes(i.id) ? e.images.filter((x) => x !== i.id) : [...e.images, i.id],
              )
            }
          >
            <img src={src(i) + '?thumb=1'} />
            <span className="grow">{i.name}</span>
            {e.images.includes(i.id) ? <b>✓ {e.images.indexOf(i.id) + 1}</b> : <Plus />}
          </button>
        ))}
      <label className="btn wide">
        <Plus />
        上传并绑定照片
        <input
          hidden
          multiple
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={(ev) => {
            const files = Array.from(ev.target.files || [])
            run(async () => {
              const before = state().p.assets.length
              await importMedia(files)
              f.change('images', [
                ...e.images,
                ...state()
                  .p.assets.slice(before)
                  .map((i) => i.id),
              ])
              set({ tab: '事件', sel: [e.id] })
            })
          }}
        />
      </label>
      {e.images.map((id) => (
        <EditPhoto key={id} id={id} e={e} p={p} />
      ))}
      {transitions(f)}
      {f.input('subtitle', '副标题')}
      {f.input('description', '描述')}
      {f.pick('category', '分类', [...new Set([...eventTypes(p), e.category])])}
      {f.pick('sentiment', '事件性质', ['重大利好', '普通利好', '中性事件', '普通利空', '重大利空'])}
      {f.pick('emotion', '情绪', moods)}
      {f.pick(
        'camera',
        '镜头',
        cameras.filter((v) => v !== '关键帧运镜'),
      )}
      {f.pick('effect', '视觉特效', ['', ...effects], ['无', ...effects])}
      {media('video', '视频')}
      {media('music', '音乐')}
      {media('sound', '音效')}
      {f.toggle('affects', '影响走势')}
      {e.affects && f.input('impact', '影响幅度 (%)')}
      <button
        disabled={!index}
        className="btn wide"
        onClick={() =>
          update((d) => {
            d.events.splice(index - 1, 0, ...d.events.splice(index, 1))
          })
        }
      >
        <ArrowUp />
        播放顺序前移
      </button>
    </>
  )
}
function Keyframes({
  c,
  m,
  p,
  jump,
}: {
  jump: (time: number) => void
  c: Clip
  m: TimelineMapping | null
  p: Project
}) {
  const frame = use((s) => s.frame)
  const [index, pick] = useState(0)
  const keys = c.pointsCamera
  const i = Math.min(index, keys.length - 1)
  const start = m?.starts[c.id] ?? 0
  const time = frame / p.video.fps - start
  const at = Math.round((time / c.duration) * 10000) / 10000
  const apply = (points: CameraPoint[]) =>
    update((d) => {
      d.clips.find((v) => v.id === c.id)!.pointsCamera = points
    })
  const key = keys[i]
  const f = key && fields(key, (d) => d.clips.find((v) => v.id === c.id)!.pointsCamera[i])
  return (
    <div className="keyEditor">
      <small>将播放头移到片段内，在当前帧添加控制点。时间随片段长度同比例变化。</small>
      <div className="keyButtons">
        {keys.map((k, j) => (
          <button
            key={j}
            className={j === i ? 'primary' : 'btn'}
            onClick={() => {
              pick(j)
              if (m)
                jump(
                  Math.max(
                    Math.ceil(start * p.video.fps),
                    Math.min(
                      Math.ceil((start + c.duration) * p.video.fps) - 1,
                      Math.round((start + k.at * c.duration) * p.video.fps),
                    ),
                  ) / p.video.fps,
                )
            }}
          >
            {(k.at * c.duration).toFixed(2)}s
          </button>
        ))}
      </div>
      <button
        className="btn wide"
        disabled={
          !m ||
          at < 0 ||
          at > 1 ||
          keys.length >= 48 ||
          keys.some(
            (k) => Math.abs(k.at - at) < 0.0001 || Math.abs(k.at * c.duration - time) < 0.6 / p.video.fps,
          )
        }
        onClick={() => {
          const next = [...keys, interpolateKeys(keys, at, c.curve)].sort((a, b) => a.at - b.at)
          apply(next)
          pick(next.findIndex((k) => k.at === at))
        }}
      >
        在当前帧添加关键帧
      </button>
      {key && f && (
        <>
          {f.slider('x', '水平位移', 0, 100)}
          {f.slider('y', '垂直位移', 0, 100)}
          {f.slider('scale', '取景倍率', 0.75, 1.8, 0.01)}
          {f.slider('rotation', '倾斜角度', -6, 6, 0.1)}
          <button
            className="btn wide"
            onClick={() => {
              apply(keys.filter((_, j) => i !== j))
              pick(Math.max(0, i - 1))
            }}
          >
            删除所选关键帧
          </button>
        </>
      )}
      <button
        className="btn wide"
        onClick={() => {
          apply(defaultKeys())
          pick(1)
        }}
      >
        重置为三点推镜
      </button>
    </div>
  )
}
function ClipForm({
  p,
  c,
  m,
  jump,
}: {
  jump: (time: number) => void
  p: Project
  c: Clip
  m: TimelineMapping | null
}) {
  const f = fields(c, (d) => d.clips.find((i) => i.id === c.id)),
    bind = [...p.events, ...p.segments],
    audio = ['音乐', '音效', '视频'].includes(c.kind),
    image = c.kind === '图片',
    text = c.kind === '字幕',
    fx = c.kind === '特效',
    camera = c.kind === '镜头'
  return (
    <>
      {f.input('name', '片段名称')}
      {text && f.input('text', '字幕内容')}
      {f.pick(
        'bind',
        '绑定事件或区间',
        [undefined, ...bind.map((i) => i.id)],
        ['独立片段', ...bind.map((i) => ('title' in i ? i.title : i.name))],
      )}
      {!c.bind && (
        <>
          <label className="toggle">
            按故事日期定位
            <input
              type="checkbox"
              checked={!!c.date}
              onChange={(e) => f.change('date', e.target.checked ? p.life.start : undefined)}
            />
          </label>
          {c.date ? f.input('date', '出现日期', 'date') : f.input('start', '视频起点 (秒)')}
        </>
      )}
      {f.input('duration', '持续时间 (秒)')}
      {image && f.toggle('pause', '暂停 K 线')}
      {camera ? (
        <>
          <Field label="表现方式">
            <Choice
              v={c.mode}
              options={cameras}
              on={(v) =>
                update((d) => {
                  const next = d.clips.find((v) => v.id === c.id)!
                  next.mode = v
                  if (v !== '关键帧运镜' && next.curve === '连续') next.curve = '柔和'
                  if (v === '关键帧运镜' && !next.pointsCamera.length) next.pointsCamera = defaultKeys()
                })
              }
            />
          </Field>
          {f.pick('curve', '运动曲线', c.mode === '关键帧运镜' ? curves : curves.filter((v) => v !== '连续'))}
          {c.mode === '关键帧运镜' ? (
            <Keyframes jump={jump} c={c} p={p} m={m} />
          ) : (
            <>
              {f.slider('x', '水平位移', 0, 100)}
              {f.slider('y', '垂直位移', 0, 100)}
              {f.slider('scale', '推拉倍率', 0.75, 1.8, 0.01)}
              {f.slider('rotation', '倾斜角度', -6, 6, 0.1)}
            </>
          )}
        </>
      ) : (
        (image || fx || text) && f.pick('mode', '表现方式', image ? modes : fx ? effects : captions)
      )}
      {audio && (
        <>
          {f.slider('volume', '音量', 0, 1, 0.01)}
          {f.input('offset', '源起点 (秒)')}
          {c.kind !== '视频' && f.toggle('loop', '循环播放')}
          {c.kind === '音乐' && f.toggle('duck', '事件时降低音量')}
        </>
      )}
      {fx && (
        <>
          {f.pick('trigger', '触发条件', triggers)}
          {c.trigger !== '指定时间' && <small>在片段有效区间内，触发后持续一秒</small>}
          {f.input('intensity', '强度')}
          {f.input('speed', '速度')}
          {f.input('count', '粒子数')}
          {['镜头光晕', '冲击碎光', '体积光束', '胶片漏光'].includes(c.mode) && (
            <>
              {f.slider('x', '光源 X', 0, 100)}
              {f.slider('y', '光源 Y', 0, 100)}
            </>
          )}
          {f.input('seed', '随机种子')}
        </>
      )}
      {(image || text || fx) && f.input('color', '颜色', 'color')}
      {(image || text || c.kind === '视频') && (
        <>
          {f.slider('x', '水平位置', 0, 100)}
          {f.slider('y', '垂直位置', 0, 100)}
          {f.slider('scale', '缩放', 0.05, 2, 0.01)}
          {f.slider('rotation', '旋转', -180, 180)}
        </>
      )}
      {image && (
        <>
          {f.input('text', '图片描述')}
          {f.pick('filter', '滤镜', filters)}
          {f.pick('fit', '适配', ['cover', 'contain'], ['填充裁剪', '完整显示'])}
          {f.slider('cropX', '裁剪中心 X', 0, 100)}
          {f.slider('cropY', '裁剪中心 Y', 0, 100)}
          {f.input('radius', '圆角')}
          {f.input('border', '边框')}
        </>
      )}
      {text && (
        <>
          {f.pick(
            'font',
            '字体',
            ['', 'Noto Sans SC', 'Microsoft YaHei', 'SimSun'],
            ['跟随项目', '思源黑体', '微软雅黑', '宋体'],
          )}
          {f.input('size', '字号')}
          {f.pick('align', '对齐', ['left', 'center', 'right'], ['左', '中', '右'])}
          {f.input('stroke', '描边')}
          {f.input('spacing', '字间距')}
          {f.input('line', '行高')}
        </>
      )}
      {(text || image) && f.input('shadow', '阴影')}
      {(image || text || fx || c.kind === '视频') && f.slider('opacity', '透明度', 0, 1, 0.01)}
      {(image || text || c.kind === '视频') && transitions(f)}
      {(fx || c.kind === '音乐' || c.kind === '音效') && (
        <div className="pair">
          {f.input('fadeIn', '淡入秒数')}
          {f.input('fadeOut', '淡出秒数')}
        </div>
      )}
    </>
  )
}
function Media({ a }: { a: MediaAsset }) {
  const f = fields(a, (d) => d.assets.find((i) => i.id === a.id))
  return (
    <>
      {a.type === '图片' ? (
        <img width="100%" src={src(a)} />
      ) : a.type === '视频' ? (
        <video width="100%" controls src={src(a)} />
      ) : (
        <audio style={{ width: '100%' }} controls src={src(a)} />
      )}
      {f.input('name', '素材名')}
      {f.input('group', '分组')}
      {a.type === '音乐' && (
        <button
          className="btn wide"
          onClick={() =>
            run(async () => {
              const res = await fetch(src(a))
              if (!res.ok) throw Error('音频文件不可用')
              const data = await analyze(new File([await res.blob()], a.name))
              update((p) => {
                const track = p.assets.find((i) => i.id === a.id)
                if (track) Object.assign(track, data)
              })
            })
          }
        >
          重新分析节拍
        </button>
      )}
      {a.type === '音乐' && a.beats.length > 0 && (
        <button
          className="btn wide"
          onClick={() =>
            update((p) => {
              const c = p.clips.find((c) => c.asset === a.id)
              p.settings.beats = a.beats
                .map((t) => t + (c?.start ?? 0) - (c?.offset ?? 0))
                .filter((t) => t >= 0)
            })
          }
        >
          使用 {a.beats.length} 个候选节拍
        </button>
      )}
      <label className="btn wide">
        替换素材
        <input
          hidden
          type="file"
          accept={accept}
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) run(() => importMedia([f], a.type === '音效', a))
          }}
        />
      </label>
      <button
        className="btn wide"
        onClick={() =>
          run(async () => {
            update((d) => {
              d.assets = d.assets.filter((i) => i.id !== a.id)
              references(d)
            })
            set({ sel: [] })
          })
        }
      >
        移除未使用的素材
      </button>
    </>
  )
}
export function Inspector({ m, jump }: { jump: (time: number) => void; m: TimelineMapping | null }) {
  const p = use((s) => s.p),
    id = use((s) => s.sel.at(-1)),
    s = p.segments.find((i) => i.id === id),
    e = p.events.find((i) => i.id === id),
    c = p.clips.find((i) => i.id === id),
    a = p.assets.find((i) => i.id === id)
  return (
    <aside className="inspector">
      <div className="title">
        {s ? '区间属性' : e ? '事件属性' : a ? '素材属性' : c ? c.kind + '属性' : '属性'}
        {(s || e || c) && (
          <Icon title="删除选中项" action={remove}>
            <Trash2 />
          </Icon>
        )}
      </div>
      <section key={id}>
        {p.settings.locked.includes(s ? '走势' : e ? '事件' : (c?.kind ?? '')) ? (
          <p>轨道已锁定，请点击时间轴左侧的锁图标解锁。</p>
        ) : s ? (
          <Stage s={s} m={m} />
        ) : e ? (
          <EventForm p={p} e={e} />
        ) : c ? (
          <ClipForm jump={jump} c={c} p={p} m={m} />
        ) : a ? (
          <Media a={a} />
        ) : (
          <p>在资源区或时间轴中选择对象</p>
        )}
      </section>
    </aside>
  )
}
