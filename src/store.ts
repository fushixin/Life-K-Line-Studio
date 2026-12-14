import { storySample, makeStory, type StoryInput } from './stories'
import { create as zustand } from 'zustand'
import { message } from 'antd'
import sample from '../examples/project.json'
import { parseProject, type Project, type StoryKind, type VisualTheme } from './model'
import { call } from './storage'
import type { Actions, Index, Opened } from '../electron/ipc/types'
import { check } from './engine'
const demo = parseProject(sample)
export const error = (e: unknown) => message.error((e as Error).message || String(e), 5)
export const run = (f: () => Promise<unknown>) => void f().catch(error)
type State = {
  p: Project
  index?: Index
  dirty: boolean
  home: boolean
  sel: string[]
  tab: string
  frame: number
  past: Project[]
  future: Project[]
  status: string
  ready: boolean
  revision: number
  dialog: string
}
export const use = zustand<State>(() => ({
  p: demo,
  dirty: false,
  home: true,
  sel: ['s2'],
  tab: '走势',
  frame: Math.round(21.35 * demo.video.fps),
  past: [],
  future: [],
  status: '加载中',
  ready: false,
  revision: 0,
  dialog: '',
}))
export const state = use.getState,
  set = use.setState
let timer: number
let lastDraft: Project | undefined
function mark(p: Project) {
  set({ p, status: '未保存', dirty: true })
  void call('dirty', true)
}
export function update(f: (p: Project) => void) {
  const { p, past } = state(),
    next = structuredClone(p)
  f(next)
  if (p.video.target !== next.video.target && next.video.target !== null) {
    for (const c of next.clips) {
      if (
        c.kind === '音乐' &&
        c.asset === 'bgm' &&
        c.start === 0 &&
        !c.bind &&
        !c.date &&
        c.duration === p.video.target
      )
        c.duration = next.video.target
    }
  }
  const valid = parseProject(next)
  if (JSON.stringify(p) === JSON.stringify(valid)) return
  set({ past: [...past.slice(-59), p], future: [] })
  mark(valid)
}
export function undo(redo = false) {
  const { p, past, future } = state(),
    prev = (redo ? future : past).at(-1)
  if (!prev) return
  set(
    redo
      ? { past: [...past, p], future: future.slice(0, -1) }
      : { past: past.slice(0, -1), future: [...future, p] },
  )
  mark(prev)
}
export async function refresh() {
  const index = await call('index')
  set({ index })
  document.documentElement.dataset.theme = index.prefs.theme
  clearInterval(timer)
  timer = window.setInterval(() => {
    if (state().dirty && lastDraft !== state().p) void save('draft')
  }, index.prefs.interval * 1000)
}
export async function save(mode: 'save' | 'draft' | 'as' | 'template' = 'save') {
  const { p, ready } = state()
  if (!ready) return false
  try {
    if (!(await call('save', p, mode))) return false
    if (p === state().p) {
      if (mode === 'draft') {
        lastDraft = p
        set({ status: '已存草稿' })
      } else if (mode === 'template') message.success('已存为模板')
      else {
        set({ dirty: false, status: '已保存' })
        await call('dirty', false)
      }
    }
    await refresh()
    return p === state().p
  } catch (e) {
    error(e)
    set({ status: '保存失败' })
    return false
  }
}
export async function home() {
  if (state().dirty && !(await save('draft'))) return
  set({ home: true, dialog: '' })
  await refresh()
}
async function enter(result: Opened | null) {
  if (!result) return
  const { p, saved } = result
  if (state().dirty && state().p.id !== p.id && !(await save('draft'))) return
  const sample = p.segments.some((s) => s.id === 's2') && (check(p).map?.duration ?? 0) > 21.35
  set({
    p,
    home: false,
    ready: true,
    past: [],
    future: [],
    frame: sample ? Math.round(21.35 * p.video.fps) : 0,
    sel: [sample ? 's2' : (p.segments[0]?.id ?? '')],
    tab: '走势',
    status: saved ? '已保存' : '未保存',
    dirty: !saved,
    dialog: '',
    revision: state().revision + 1,
  })
  lastDraft = undefined
  await call('dirty', !saved)
  await refresh()
}
export const openProject = async (...args: Parameters<Actions['open']>) => enter(await call('open', ...args))
export const example = async (kind: StoryKind, theme?: VisualTheme) => {
  const result = await call('create', demo, 'sample')
  if (kind !== '人生') result.p = { ...storySample(kind, result.p.assets), id: result.p.id }
  if (theme) result.p.settings.theme = theme
  await enter(result)
}
export async function duplicate() {
  const p = state().p
  await enter(await call('create', { ...p, name: p.name + ' 副本' }, 'copy'))
}
export async function create(input: StoryInput) {
  const p = makeStory(input, demo.assets),
    settings = state().index!.prefs
  const { short, aspect, fps } = settings,
    long = Math.round((short * 8) / 9) * 2
  p.video = {
    ...p.video,
    width: aspect === '16:9' ? long : short,
    height: aspect === '9:16' ? long : short,
    fps,
  }
  const result = await call('create', p, p.assets.length ? 'sample' : 'empty')
  p.id = result.p.id
  await enter({ p, saved: false })
}
export async function boot() {
  await refresh()
  await openProject('pending')
}
export function select(id: string, multi = false) {
  const { p, sel } = state()
  const tab = p.segments.some((s) => s.id === id)
    ? '走势'
    : p.events.some((e) => e.id === id)
      ? '事件'
      : (p.clips.find((c) => c.id === id)?.kind ?? '素材')
  set({
    sel: multi ? (sel.includes(id) ? sel.filter((x) => x !== id) : [...sel, id]) : [id],
    tab: ['图片', '视频'].includes(tab) ? '素材' : ['音乐', '音效'].includes(tab) ? '音频' : tab,
  })
}
export function remove() {
  const { sel, p } = state()
  const track = (id: string) =>
    p.events.some((e) => e.id === id)
      ? '事件'
      : p.segments.some((s) => s.id === id)
        ? '走势'
        : (p.clips.find((c) => c.id === id)?.kind ?? '')
  if (sel.some((id) => p.settings.locked.includes(track(id)))) {
    message.warning('请先解锁对应轨道')
    return
  }
  if (!sel.length || !confirm('删除选中对象？可撤销。')) return
  update((d) => {
    d.segments = d.segments.filter((i) => !sel.includes(i.id))
    d.events = d.events.filter((i) => !sel.includes(i.id))
    d.clips = d.clips.filter((i) => !sel.includes(i.id))
    for (const c of d.clips)
      if (sel.includes(c.bind || '')) {
        c.start = check(p).map?.starts[c.id] ?? c.start
        delete c.bind
      }
  })
  set({ sel: [] })
}
