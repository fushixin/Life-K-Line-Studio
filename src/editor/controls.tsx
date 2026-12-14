import { defaultKeys } from '../engine/camera'
import { eventLabel, eventTypes, stories } from '../stories'
import { useState, useEffect, type ReactNode } from 'react'
import { message } from 'antd'
import { ChevronDown, Plus, Minus } from 'lucide-react'
import { state, update, select } from '../store'
import { uid, clip, segment, event, type Project } from '../model'
import { check, day, iso } from '../engine'
export const pct = (n: number) => (n > 0 ? '+' : '') + Number(n.toFixed(2)) + '%'
export const clock = (n: number) =>
  [Math.floor(n / 60), Math.floor(n % 60)].map((n) => String(n).padStart(2, '0')).join(':')
export const tc = (frame: number, fps: number) =>
  clock(frame / fps) + ':' + String(frame % fps).padStart(2, '0')
export const hue = (n: number) => (n === 0 ? '#f7ba59' : n > 0 ? '#ff6365' : '#28d3a4')
export function Icon({
  children,
  title,
  action,
  active = false,
  disabled = false,
}: {
  children: ReactNode
  title: string
  action: () => void
  active?: boolean
  disabled?: boolean
}) {
  return (
    <button
      className={'icon ' + (active ? 'lit' : '')}
      disabled={disabled}
      title={title}
      aria-label={title}
      onClick={action}
    >
      {children}
    </button>
  )
}
export function Choice({
  v,
  options,
  on,
  labels,
}: {
  v: any
  options: readonly any[]
  on: (v: any) => void
  labels?: string[]
}) {
  return (
    <div className="choice">
      <select value={v ?? ''} onChange={(e) => on(options[e.target.selectedIndex])}>
        {options.map((k, i) => (
          <option key={i} value={k ?? ''}>
            {labels?.[i] ?? k}
          </option>
        ))}
      </select>
      <ChevronDown size={14} />
    </div>
  )
}
export function Input({
  v,
  on,
  type = 'text',
  min,
  max,
  step,
  placeholder,
}: {
  v: any
  on: (x: any) => void
  type?: string
  min?: number
  max?: number
  step?: number
  placeholder?: string
}) {
  const [s, write] = useState(String(v ?? ''))
  useEffect(() => write(String(v ?? '')), [v])
  return (
    <input
      type={type}
      step={step ?? 'any'}
      min={min}
      max={max}
      value={s}
      placeholder={placeholder}
      onChange={(e) => {
        const val = e.target.value
        write(val)
        if (!e.target.validity.valid || (!val && type !== 'text') || (type === 'date' && val.length !== 10))
          return
        try {
          on(type === 'number' ? +val : val)
        } catch {
          /* Incomplete values remain local until blur. */
        }
      }}
      onBlur={() => write(String(v ?? ''))}
    />
  )
}
export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  )
}
export function fields(obj: any, find: (p: Project) => any) {
  const change = (key: string, v: any) =>
    update((p) => {
      find(p)[key] = v
    })
  const input = (
    key: string,
    title: string,
    type = typeof obj[key] === 'number' ? 'number' : 'text',
    min?: number,
    max?: number,
  ) => (
    <Field key={key} label={title}>
      <Input type={type} min={min} max={max} v={obj[key]} on={(x) => change(key, x)} />
    </Field>
  )
  const pick = (key: string, title: string, options: readonly any[], labels?: string[]) => (
    <Field key={key} label={title}>
      <Choice v={obj[key]} options={options} labels={labels} on={(x) => change(key, x)} />
    </Field>
  )
  const toggle = (key: string, title: string) => (
    <label key={key} className="toggle">
      {title}
      <input type="checkbox" checked={!!obj[key]} onChange={(e) => change(key, e.target.checked)} />
    </label>
  )
  const slider = (key: string, title: string, min: number, max: number, step = 1, suffix = '') => (
    <label key={key} className="slider">
      <span>{title}</span>
      <input
        type="range"
        value={obj[key]}
        min={min}
        max={max}
        step={step}
        style={{
          background:
            'linear-gradient(90deg,var(--mint) ' + ((obj[key] - min) / (max - min)) * 100 + '%,#393d46 0)',
        }}
        onChange={(e) => change(key, +e.target.value)}
      />
      <div>
        <Input v={obj[key]} on={(x) => change(key, x)} type="number" min={min} />
        {suffix}
      </div>
    </label>
  )
  return { change, input, pick, toggle, slider }
}
export function addStage() {
  const { p } = state(),
    m = check(p).map,
    free = m?.list.find((s) => !p.segments.some((i) => i.id === s.id))
  let start = free?.start,
    end = free?.end
  if (!start) {
    const prev = [...p.segments].sort((a, b) => a.end.localeCompare(b.end)).at(-1)
    if (!prev || prev.start === prev.end) return message.warning('请先调整日期，留出新区间')
    if (
      !confirm('暂无空档。将「' + prev.name + '」按日期平分，原目标在前半段完成，后半段默认横盘。是否继续？')
    )
      return
    end = prev.end
    start = iso(Math.ceil((day(prev.start) + day(end)) / 2))
  }
  const next = segment.parse({ id: uid(), name: '新阶段', start, end, trend: '窄幅横盘', change: 0 })
  update((d) => {
    if (!free) d.segments.find((s) => s.end === end)!.end = iso(day(next.start) - 1)
    d.segments.push(next)
    d.segments.sort((a, b) => a.start.localeCompare(b.start))
  })
  select(next.id)
}
export function addEvent() {
  const { p, frame } = state(),
    date = check(p).map?.at(frame / p.video.fps).date ?? p.life.start
  const e = event.parse({
    id: uid(),
    title: '新的' + eventLabel(p),
    category: p.settings.story === '人生' ? '成长' : eventTypes(p)[0],
    camera: stories[p.settings.story].camera,
    date,
  })
  update((d) => {
    d.events.push(e)
  })
  select(e.id)
}
export function insert(kind: string, mode: string, asset?: string) {
  const { p, frame } = state(),
    m = check(p).map,
    a = p.assets.find((i) => i.id === asset)
  const limit = kind === '音乐' || kind === '音效' ? m?.duration : m?.end
  const duration = Math.min(a?.length ?? 3, limit ?? 3),
    start = Math.min(frame / p.video.fps, (limit ?? 45) - duration)
  const item = clip.parse({
    id: uid(),
    name: a?.name ?? mode,
    kind,
    mode,
    asset,
    start,
    duration,
    ...(kind === '字幕'
      ? { text: '输入字幕', y: 88 }
      : kind === '镜头'
        ? { scale: 1.16, pointsCamera: mode === '关键帧运镜' ? defaultKeys() : [] }
        : kind === '图片'
          ? { scale: 0.5 }
          : kind === '特效'
            ? { color: '#ffb458' }
            : {}),
  })
  update((d) => d.clips.push(item))
  select(item.id)
}
export function Stepper({ n, on }: { n: number; on: (n: number) => void }) {
  return (
    <div className="row">
      <Icon title="缩短" action={() => on(Math.max(0.1, n - 1))}>
        <Minus />
      </Icon>
      <Input type="number" min={0.1} v={n} on={on} />
      <Icon title="延长" action={() => on(n + 1)}>
        <Plus />
      </Icon>
    </div>
  )
}
