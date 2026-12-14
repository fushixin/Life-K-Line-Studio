import type { Project } from '../../src/model'
import { z } from 'zod'
export const options = z.object({
  filename: z
    .string()
    .trim()
    .regex(/^[\p{L}\p{N} _-]{1,80}$/u),
  quick: z.boolean(),
  frame: z.number().int().nonnegative().optional(),
  bitrate: z.number().int().min(0).max(200),
  audioBitrate: z.number().int().min(64).max(320),
  crf: z.number().int().min(10).max(35),
})
export const prefs = z.object({
  language: z.enum(['简体中文', 'English']).default('简体中文'),
  theme: z.enum(['深色', '深蓝']).default('深色'),
  aspect: z.enum(['16:9', '9:16', '1:1']).default('9:16'),
  short: z.union([z.literal(720), z.literal(1080), z.literal(1440), z.literal(2160)]).default(1080),
  fps: z.union([z.literal(24), z.literal(30), z.literal(60)]).default(60),
  interval: z.number().int().min(5).max(3600).default(30),
  mode: z.enum(['流畅预览', '均衡模式', '高质量模式', '最终渲染模式']).default('均衡模式'),
  preview: z.number().int().min(240).max(4320).default(1080),
  rate: z.number().int().min(12).max(60).default(60),
  particles: z.number().int().min(0).max(500).default(100),
  low: z.boolean().default(false),
  threads: z.number().int().min(1).max(32).default(3),
  cpu: z.number().int().min(1).max(100).default(80),
  memory: z.enum(['节省', '标准', '充足']).default('标准'),
  gpu: z.boolean().default(true),
  hardware: z.boolean().default(false),
  cacheMB: z.number().int().min(128).max(8192).default(1024),
  keys: z.boolean().default(true),
  update: z.enum(['离线', '手动检查本地安装包']).default('离线'),
})
export type Prefs = z.infer<typeof prefs>
export type Folders = Record<'projects' | 'exports' | 'cache' | 'temporary', string>
export type Summary = {
  id: string
  name: string
  path: string
  modified: number
  duration: number
  size: string
  cover: string
  backup?: boolean
}
export type Index = {
  recent: Summary[]
  drafts: Summary[]
  templates: Summary[]
  prefs: Prefs
  folders: Folders
  version: string
}
export type Config = z.infer<typeof options>
export type Job = {
  id: string
  name: string
  path: string
  cover: string
  size: string
  fps: number
  codec: string
  frames: number
  done: number
  progress: number
  log: string[]
  status: 'queued' | 'running' | 'canceling' | 'done' | 'failed' | 'canceled'
  started: number
  ended: number
}
export type Snapshot = {
  p: Project
  config: Config
  job: Job
  prefs: Prefs
  root: string
  media: string
  temp: string
}
export type Opened = { p: Project; saved: boolean }
export type Actions = {
  index: () => Index
  open: (
    mode: 'file' | 'recent' | 'backup' | 'draft' | 'template' | 'pending',
    key?: string,
  ) => Promise<Opened | null>
  create: (p: Project, source: 'empty' | 'sample' | 'copy') => Promise<Opened>
  save: (p: Project, mode: 'save' | 'as' | 'draft' | 'template') => Promise<boolean>
  forget: (id: string, kind: 'recent' | 'draft' | 'template') => void
  upload: (id: string, name: string, bytes: Uint8Array) => Promise<void>
  settings: (settings: Prefs) => void
  directory: (key: keyof Folders) => Promise<string>
  dirty: (value: boolean) => void
  window: (action: 'maximize' | 'minimize' | 'close' | 'logs' | 'clear' | 'full') => Promise<void>
  preview: (p: Project, frame: number) => void
  monitor: () => { p: Project; frame: number } | null
  enqueue: (p: Project, cfg: Config) => Promise<Job>
  jobs: () => Job[]
  task: (id: string, action: 'play' | 'show' | 'cancel' | 'retry') => Promise<void>
}
export type Bridge = {
  invoke: <K extends keyof Actions>(
    key: K,
    ...args: Parameters<Actions[K]>
  ) => Promise<Awaited<ReturnType<Actions[K]>>>
  listen: (cb: (event: string) => void) => () => void
}
declare global {
  interface Window {
    studio: Bridge
  }
}
