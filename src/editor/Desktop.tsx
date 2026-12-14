import { useState, useEffect } from 'react'
import { Player } from '@remotion/player'
import { Modal, message } from 'antd'
import {
  FolderOpen,
  Plus,
  Minus,
  Square,
  X,
  Settings,
  Play,
  ArrowRight,
  History,
  Clapperboard,
  Folder,
  Trash2,
  Copy,
  PanelTop,
  Home as House,
} from 'lucide-react'
import {
  use,
  run,
  state,
  set,
  save,
  refresh,
  duplicate,
  example,
  home,
  openProject,
  update,
  select,
} from '../store'
import { call } from '../storage'
import { storyKinds, themes, uid, type Project } from '../model'
import { storySamples } from '../stories'
import { StoryDialog, StoryShape } from './Stories'
import { Icon, Input, Choice, clock } from './controls'
import { importMedia } from './media'
import { LifeKlineComposition } from '../video/Scene'
import { check } from '../engine'
import type { Summary, Folders, Prefs } from '../../electron/ipc/types'
import mark from '../../resources/icons/128.png'
import night from '../../examples/media/night.jpg'
import dawn from '../../examples/media/dawn.jpg'
import moon from '../../examples/media/moon.jpg'
import summit from '../../examples/media/summit.jpg'

export const newProject = () => set({ dialog: 'new' })
const open = () => run(() => openProject('file'))
const english = () => state().index?.prefs.language === 'English'
function Title() {
  const isHome = use((s) => s.home)
  return (
    <div className="bar">
      <img width={20} src={mark} />
      人生 K 线创作工作室<span>Life K-Line Studio</span>
      <div className="grow" />
      {!isHome && (
        <Icon title="项目首页" action={() => run(home)}>
          <House />
        </Icon>
      )}
      <Icon title="渲染队列" action={() => set({ dialog: 'jobs' })}>
        <Clapperboard />
      </Icon>
      <Icon title="软件设置" action={() => set({ dialog: 'settings' })}>
        <Settings />
      </Icon>
      <Icon title="全屏窗口" action={() => call('window', 'full')}>
        <PanelTop />
      </Icon>
      <Icon title="最小化" action={() => call('window', 'minimize')}>
        <Minus />
      </Icon>
      <Icon title="最大化或还原" action={() => call('window', 'maximize')}>
        <Square />
      </Icon>
      <Icon title="关闭" action={() => call('window', 'close')}>
        <X />
      </Icon>
    </div>
  )
}
function Row({ row: r, kind }: { row: Summary; kind: 'recent' | 'draft' | 'template' }) {
  return (
    <div className="entry">
      <button onClick={() => run(() => openProject(kind, r.id))}>
        <img src={r.cover} />
        <div>
          <b>{r.name}</b>
          <small title={r.path}>{r.path || '本机草稿'}</small>
        </div>
      </button>
      <span>
        {r.size}　{clock(r.duration)}
      </span>
      <span>{new Date(r.modified).toLocaleString()}</span>
      <div className="row">
        {r.backup && (
          <Icon title="恢复上一版副本" action={() => run(() => openProject('backup', r.id))}>
            <History />
          </Icon>
        )}
        <Icon
          title="移出列表"
          action={() =>
            run(async () => {
              if (confirm('从列表中移除该记录？')) {
                await call('forget', r.id, kind)
                await refresh()
              }
            })
          }
        >
          <Trash2 />
        </Icon>
      </div>
    </div>
  )
}
export function Projects() {
  const index = use((s) => s.index)!
  return (
    <>
      <button className="primary wide" onClick={newProject}>
        <Plus />
        新建项目
      </button>
      <button className="btn wide" onClick={open}>
        <FolderOpen />
        打开本地项目
      </button>
      <button className="btn wide" onClick={() => run(duplicate)}>
        <Copy />
        复制当前项目
      </button>
      <button className="btn wide" onClick={() => save('as')}>
        另存为 .lkproj
      </button>
      <button className="btn wide" onClick={() => save('template')}>
        存为我的模板
      </button>
      <button className="btn wide" onClick={() => run(home)}>
        项目首页与草稿
      </button>
      <h4>最近使用</h4>
      {index.recent.map((r) => (
        <button key={r.id} className="item" onClick={() => run(() => openProject('recent', r.id))}>
          <img src={r.cover} />
          {r.name}
        </button>
      ))}
    </>
  )
}
function Chart({ seed }: { seed: number }) {
  return (
    <svg viewBox="0 0 270 100" preserveAspectRatio="none">
      {Array.from({ length: 25 }, (_, i) => {
        const x = 5 + i * 11,
          y = 68 - i * 1.95 + Math.sin(i * 0.56 + seed) * 10 + Math.cos(i * 2) * 4,
          c = Math.sin(i * 7.1 + seed) > 0.2 ? '#32dfba' : '#ff6868'
        return (
          <g key={i} fill={c}>
            <path d={'M' + x + ' ' + (y - 12) + 'v25'} stroke={c} />
            <rect x={x - 3} y={y - 6} width={6} height={9 + (i % 5)} rx=".8" />
          </g>
        )
      })}
    </svg>
  )
}
function Start() {
  const index = use((s) => s.index)!,
    ready = use((s) => s.ready),
    en = english()
  const [tab, choose] = useState<'recent' | 'draft' | 'template'>(index.drafts.length ? 'draft' : 'recent')
  const rows = tab === 'recent' ? index.recent : tab === 'draft' ? index.drafts : index.templates
  return (
    <div className="start">
      <div className="startBody">
        <div className="welcome">
          <div className="grow">
            <h1>{en ? 'My studio' : '我的工作室'}</h1>
            <small>
              {en ? 'Local projects' : '本地项目'}　/　Life K-Line Studio　v{index.version}
            </small>
          </div>
          {ready && (
            <button className="btn" onClick={() => set({ home: false })}>
              继续编辑
              <ArrowRight />
            </button>
          )}
          <button className="btn" onClick={open}>
            <FolderOpen />
            {en ? 'Open project' : '打开本地项目'}
          </button>
          <button className="primary" onClick={newProject}>
            <Plus />
            {en ? 'New project' : '新建项目'}
          </button>
        </div>
        <h3>{en ? 'Story examples' : '故事示例'}</h3>
        <div className="storyFeatures">
          <div className="feature">
            <div>
              <small>01　 /　 {en ? 'LIFE STORY' : '人生故事'}</small>
              <h2>人生行情 · 山海之间</h2>
              <p>45 秒　 ·　 1920 × 1080　 ·　 60 FPS</p>
              <button className="demoButton" onClick={() => run(() => example('人生'))}>
                <Play fill="currentColor" />
                {en ? 'Open life example' : '打开人生示例'}
              </button>
            </div>
            <Chart seed={1} />
          </div>
          <div className="feature romance">
            <div>
              <small>02　 /　 {en ? 'LOVE STORY' : '爱情故事'}</small>
              <h2>{storySamples.爱情.profile.title}</h2>
              <p>11 个阶段　 ·　 45 秒　 ·　 1080P 60 FPS</p>
              <button className="loveButton" onClick={() => run(() => example('爱情'))}>
                <Play fill="currentColor" />
                {en ? 'Open love example' : '打开爱情示例'}
              </button>
            </div>
          </div>
        </div>
        <div className="storySamples">
          {storyKinds
            .filter((kind) => kind !== '人生' && kind !== '爱情')
            .map((kind) => {
              const { profile } = storySamples[kind]
              const label = en
                ? { 友情: 'Friendship', 亲情: 'Family', 事业: 'Career', 情绪: 'Mood', 自定义: 'Custom' }[kind]
                : kind
              return (
                <button
                  key={kind}
                  onClick={() => run(() => example(kind))}
                  aria-label={en ? 'Open ' + label + ' example' : '打开' + kind + '示例'}
                >
                  <span style={{ color: profile.accent }}>
                    {label}
                    <StoryShape profile={profile} />
                  </span>
                  <b>{profile.title}</b>
                  <small>{profile.metric}</small>
                  <ArrowRight />
                </button>
              )
            })}
        </div>
        <h3>{en ? 'Video templates' : '视频模板'}</h3>
        <div className="cards">
          {themes.map((v, i) => (
            <button key={v} onClick={() => run(() => example('人生', v))}>
              <div style={{ backgroundImage: 'url(' + [night, dawn, summit, moon, night][i] + ')' }}>
                <Chart seed={i} />
              </div>
              <b>{v}</b>
              <ArrowRight />
            </button>
          ))}
        </div>
        <div className="categories">
          {(['recent', 'draft', 'template'] as const).map((k, i) => (
            <button key={k} className={tab === k ? 'current' : ''} onClick={() => choose(k)}>
              {(en ? ['Recent', 'Drafts', 'My templates'] : ['最近使用', '恢复草稿', '我的模板'])[i]}
              <small>{[index.recent, index.drafts, index.templates][i].length}</small>
            </button>
          ))}
        </div>
        {rows.map((r) => (
          <Row key={r.id} row={r} kind={tab} />
        ))}
        {!rows.length && (
          <div className="empty">
            <Folder />{' '}
            {tab === 'recent'
              ? en
                ? 'Saved projects will appear here'
                : '保存项目后，可在这里快速打开'
              : tab === 'draft'
                ? '没有待恢复的草稿'
                : '在编辑器的项目栏中选择「存为我的模板」'}
          </div>
        )}
      </div>
    </div>
  )
}
function SettingsPage() {
  const index = use((s) => s.index)!,
    [p, write] = useState(index.prefs)
  const field = (name: keyof Prefs, label: string, choices?: unknown[], min = 1, max = 100) => {
    const on = (value: unknown) => write({ ...p, [name]: value })
    return (
      <label>
        {label}
        {choices ? (
          <Choice v={p[name]} options={choices} on={on} />
        ) : typeof p[name] === 'boolean' ? (
          <input type="checkbox" checked={!!p[name]} onChange={(e) => on(e.target.checked)} />
        ) : (
          <Input type="number" min={min} max={max} v={p[name]} on={on} />
        )}
      </label>
    )
  }
  return (
    <Modal
      open
      title={'软件设置　 /　 Life K-Line Studio ' + index.version}
      width={760}
      okText="保存设置"
      cancelText="取消"
      onCancel={() => set({ dialog: '' })}
      onOk={() =>
        run(async () => {
          await call('settings', p)
          await refresh()
          set({ dialog: '' })
          message.success('设置已保存，GPU 与磁盘缓存配置重启生效')
        })
      }
    >
      <section className="prefs">
        <h4>通用与项目默认值</h4>
        <div>
          {field('language', '首页语言', ['简体中文', 'English'])}
          {field('theme', '界面主题', ['深色', '深蓝'])}
          {field('aspect', '画面比例', ['9:16', '16:9', '1:1'])}
          {field('short', '短边 px', [720, 1080, 1440, 2160])}
          {field('fps', '帧率', [24, 30, 60])}
          {field('interval', '草稿间隔（秒）', undefined, 5, 3600)}
        </div>
        <h4>存储位置 · 选择后立即生效</h4>
        {(Object.keys(index.folders) as (keyof Folders)[]).map((k) => (
          <button
            key={k}
            onClick={() =>
              run(async () => {
                await call('directory', k)
                await refresh()
              })
            }
          >
            <FolderOpen />
            {{ projects: '项目', exports: '导出', cache: '缓存', temporary: '临时' }[k]}　{index.folders[k]}
          </button>
        ))}
        <h4>预览与渲染</h4>
        <div>
          <label>
            性能模式
            <Choice
              v={p.mode}
              options={['流畅预览', '均衡模式', '高质量模式', '最终渲染模式']}
              on={(mode) => {
                const i = ['流畅预览', '均衡模式', '高质量模式', '最终渲染模式'].indexOf(mode)
                write({
                  ...p,
                  mode,
                  preview: [540, 1080, 2160, 4320][i],
                  rate: [24, 30, 60, 60][i],
                  low: i === 0,
                  particles: [20, 100, 240, 500][i],
                })
              }}
            />
          </label>
          {field('preview', '预览短边上限', undefined, 240, 4320)}
          {field('rate', '预览帧率上限', [24, 30, 60])}
          {field('particles', '粒子上限', undefined, 0, 500)}
          {field('low', '低特效预览')}
          {field('threads', '渲染并发页数', undefined, 1, 32)}
          {field('cpu', 'CPU 核心预算 %')}
          {field('memory', '内存策略', ['节省', '标准', '充足'])}
          {field('gpu', '界面 GPU 加速')}
          {field('hardware', '优先硬件编码')}
          {field('cacheMB', '磁盘缓存 MB', undefined, 128, 8192)}
          {field('keys', '时间轴快捷键')}
          {field('update', '更新', ['离线', '手动检查本地安装包'])}
        </div>
        <p>
          硬件编码采用指定码率，未指定时使用 16 Mbps。CPU
          核心预算限制并发页数。版本更新通过本地安装包手动完成。
        </p>
        <button
          onClick={() =>
            run(async () => {
              await call('window', 'clear')
              message.success('缓存已清理')
            })
          }
        >
          清理缓存
        </button>
        <button onClick={() => call('window', 'logs')}>打开日志目录</button>
        <p>
          关于　人生 K 线创作工作室 · 使用 Remotion、FFmpeg（GPL）及 Noto Sans SC。第三方许可见
          resources/runtime/THIRD_PARTY.txt。
        </p>
      </section>
    </Modal>
  )
}
export function Detached() {
  const [item, show] = useState<{ p: Project; frame: number } | null>(null)
  useEffect(() => {
    const reload = () => run(async () => show(await call('monitor')))
    reload()
    return window.studio.listen(reload)
  }, [])
  if (!item) return null
  const { p, frame } = item,
    m = check(p).map
  return (
    m && (
      <Player
        key={p.id + frame}
        component={LifeKlineComposition}
        inputProps={{ p, base: 'lk-media://local' }}
        durationInFrames={m.frames}
        compositionWidth={p.video.width}
        compositionHeight={p.video.height}
        fps={p.video.fps}
        initialFrame={frame}
        controls
        style={{ width: '100vw', height: '100vh' }}
      />
    )
  )
}
export const typing = (e: Event) => {
  const el = e.target as HTMLElement
  return el.isContentEditable || !!el.closest?.('input,textarea,select,[role=textbox],.ant-modal')
}
export function Desktop({ children }: { children: React.ReactNode }) {
  const index = use((s) => s.index),
    isHome = use((s) => s.home),
    dialog = use((s) => s.dialog)
  useEffect(() => {
    let copy: Project | undefined,
      ids: string[] = []
    function command(action: string) {
      if (action === 'new') newProject()
      if (action === 'open' || action === 'pending')
        run(() => openProject(action === 'open' ? 'file' : 'pending'))
      if (action === 'saveClose')
        run(async () => {
          if (await save()) await call('window', 'close')
        })
      if (!state().ready) return
      if (action === 'save' || action === 'as') void save(action)
      if (action === 'export') set({ home: false, dialog: 'export' })
    }
    function key(e: KeyboardEvent) {
      if (typing(e) || state().dialog || e.isComposing) return
      if (e.key === 'Escape' && !document.fullscreenElement && window.innerHeight === screen.height)
        void call('window', 'full')
      if (!e.ctrlKey) return
      const action = (
        { n: 'new', o: 'open', s: e.shiftKey ? 'as' : 'save', e: 'export' } as Record<string, string>
      )[e.key.toLowerCase()]
      if (action) {
        e.preventDefault()
        command(action)
      }
      if (state().home || !state().index?.prefs.keys) return
      if (e.key === 'c') {
        copy = state().p
        ids = state().sel
        e.preventDefault()
      }
      if (e.key === 'v' && copy?.id === state().p.id && ids.length) {
        const old = copy,
          now = state().frame / old.video.fps,
          m = check(state().p).map
        if (!m) return
        const list = [...old.events, ...old.clips].filter((a) => ids.includes(a.id))
        if (!list.length) return
        e.preventDefault()
        let last = ''
        update((p) => {
          for (const a of list) {
            if (p.settings.locked.includes('kind' in a ? a.kind : '事件')) continue
            last = uid()
            if ('kind' in a)
              p.clips.push({
                ...a,
                id: last,
                bind: undefined,
                date: undefined,
                start: Math.max(0, Math.min(now, m.end - a.duration)),
              })
            else p.events.push({ ...a, id: last, date: m.at(now).date })
          }
        })
        if (last) select(last)
      }
    }
    const paste = (e: ClipboardEvent) => {
      if (!typing(e) && !state().home && !state().dialog && e.clipboardData?.files.length)
        run(() => importMedia(Array.from(e.clipboardData!.files)))
    }
    const drag = (e: DragEvent) => e.preventDefault()
    const drop = (e: DragEvent) => {
      if (!e.defaultPrevented && !state().home && e.dataTransfer?.files.length)
        run(() => importMedia(Array.from(e.dataTransfer!.files)))
      e.preventDefault()
    }
    const off = window.studio.listen(command)
    window.addEventListener('keydown', key)
    window.addEventListener('paste', paste)
    window.addEventListener('dragover', drag)
    window.addEventListener('drop', drop)
    return () => {
      off()
      window.removeEventListener('keydown', key)
      window.removeEventListener('paste', paste)
      window.removeEventListener('dragover', drag)
      window.removeEventListener('drop', drop)
    }
  }, [])
  if (!index)
    return (
      <div className="loading">
        <img width={64} src={mark} />
        人生 K 线创作工作室
      </div>
    )
  return (
    <>
      <Title />
      {isHome ? <Start /> : children}
      {dialog === 'new' && <StoryDialog />}
      {dialog === 'settings' && <SettingsPage />}
    </>
  )
}
export function Divider({ side }: { side: 'left' | 'right' | 'track' }) {
  return (
    <div
      className={'divider ' + side}
      onPointerDown={(e) => {
        const el = e.currentTarget
        el.setPointerCapture(e.pointerId)
        el.onpointermove = (e) => {
          const n =
            side === 'track'
              ? Math.min(innerHeight * 0.49, Math.max(175, innerHeight - e.clientY))
              : side === 'left'
                ? Math.max(205, Math.min(innerWidth * 0.28, e.clientX - 66))
                : Math.max(246, Math.min(innerWidth * 0.3, innerWidth - e.clientX))
          document.documentElement.style.setProperty('--' + side, n + 'px')
        }
        el.onlostpointercapture = () => (el.onpointermove = null)
      }}
    />
  )
}
