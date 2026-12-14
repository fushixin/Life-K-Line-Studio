import { metric } from './stories'
import { useRef, useEffect, useMemo, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Player, type PlayerRef } from '@remotion/player'
import { ConfigProvider, theme, Dropdown, unstableSetRender } from 'antd'
import {
  ChevronDown,
  CloudCheck,
  Undo2,
  Redo2,
  Save,
  Monitor,
  Maximize,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  RotateCcw,
  Volume2,
  VolumeX,
  Expand,
  TriangleAlert,
  SquareDashed,
  ArrowUpFromLine,
} from 'lucide-react'
import { Rail, Library } from './editor/Library'
import { Inspector } from './editor/Inspector'
import { Timeline } from './editor/Timeline'
import { ExportDialog } from './editor/Export'
import { Icon, Choice, tc, hue, pct } from './editor/controls'
import { LifeKlineComposition } from './video/Scene'
import { set, use, state, update, undo, boot, run, save } from './store'
import { call } from './storage'
import { Desktop, Detached, Divider, typing, newProject } from './editor/Desktop'
import { ask } from './editor/ask'
import { remove, home } from './store'
import logo from '../resources/icons/128.png'
import { age, check, clamp, type TimelineMapping } from './engine'
import './style.css'
import './editor/desktop.css'
// Ant Design 5's static dialogs and message roots need React 19's client renderer.
const roots = new WeakMap<Element | DocumentFragment, ReturnType<typeof createRoot>>()
unstableSetRender((node, container) => {
  const root = roots.get(container) ?? createRoot(container)
  roots.set(container, root)
  root.render(node)
  return async () => {
    await Promise.resolve()
    root.unmount()
    roots.delete(container)
  }
})
ConfigProvider.config({
  holderRender: (children) => (
    <ConfigProvider theme={{ algorithm: theme.darkAlgorithm, token: { colorPrimary: '#31dfbf' } }}>
      {children}
    </ConfigProvider>
  ),
})
function Logo() {
  return <img width={30} src={logo} />
}
function Header({ full }: { full: () => void }) {
  const p = use((s) => s.p),
    status = use((s) => s.status),
    past = use((s) => s.past),
    future = use((s) => s.future),
    ratio = p.video.width / p.video.height
  const aspect = ratio === 16 / 9 ? '16:9' : ratio === 9 / 16 ? '9:16' : ratio === 1 ? '1:1' : '自定义'
  return (
    <header>
      <div className="brand">
        <Logo />
        人生 K 线
      </div>
      <i />
      <Dropdown
        trigger={['click']}
        menu={{
          items: [
            { key: 'projects', label: '项目管理与导入' },
            { key: 'new', label: '新建项目' },
            { key: 'rename', label: '重命名' },
            { key: 'as', label: '另存为 .lkproj' },
          ],
          onClick: async ({ key }) => {
            if (key === 'new') newProject()
            else if (key === 'as') await save('as')
            else if (key === 'projects') run(home)
            else if (key === 'rename') {
              const name = await ask('项目名称', p.name)
              if (name) update((d) => (d.name = name))
            } else set({ dialog: key })
          },
        }}
      >
        <button className="projectName">
          {p.name}
          <ChevronDown size={14} />
        </button>
      </Dropdown>
      <span className="saved">
        <CloudCheck size={16} />
        {status}
      </span>
      <i />
      <Icon title="撤销 Ctrl+Z" action={() => undo()} disabled={!past.length}>
        <Undo2 />
      </Icon>
      <Icon title="重做 Ctrl+Y" action={() => undo(true)} disabled={!future.length}>
        <Redo2 />
      </Icon>
      <Icon title="保存 Ctrl+S" action={() => save()}>
        <Save />
      </Icon>
      <div className="grow" />
      <div className="ratio">
        <Monitor />
        <Choice
          v={aspect}
          options={['16:9', '9:16', '1:1', '自定义']}
          on={(x) => {
            if (x === '自定义') {
              set({ tab: '基础' })
              return
            }
            update((d) => {
              const short = Math.min(d.video.width, d.video.height),
                long = Math.round((short * 8) / 9) * 2
              d.video.width = x === '16:9' ? long : short
              d.video.height = x === '9:16' ? long : short
            })
          }}
        />
      </div>
      <i />
      <button className="previewBtn" onClick={full}>
        <Expand />
        全屏预览
      </button>
      <button className="primary" onClick={() => set({ dialog: 'export' })}>
        <ArrowUpFromLine />
        导出视频
      </button>
    </header>
  )
}
function Studio() {
  const p = use((s) => s.p),
    ready = use((s) => s.ready),
    pref = use((s) => s.index!.prefs),
    ref = useRef<PlayerRef>(null),
    screen = useRef<HTMLDivElement>(null)
  const { map: m, error } = useMemo(() => check(p), [p])
  const [playing, play] = useState(false),
    [mute, silence] = useState(false),
    [safe, outline] = useState(false),
    [scale, zoom] = useState(1),
    [light, quality] = useState(pref.low)
  const fps = p.video.fps,
    rate = Math.min(fps, pref.rate),
    ratio = rate / fps,
    display = Math.min(1, pref.preview / Math.min(p.video.width, p.video.height)),
    props = useMemo(
      () => ({ p, base: 'lk-media://local', light, particles: pref.particles }),
      [p, light, pref.particles],
    )
  useEffect(() => quality(pref.low), [pref.low])
  const jump = (sec: number) => {
    if (m) {
      const f = clamp(Math.round(sec * fps), 0, m.frames - 1)
      ref.current?.seekTo(Math.floor(f * ratio))
      set({ frame: f })
    }
  }
  function full() {
    if (document.fullscreenElement) document.exitFullscreen()
    else screen.current?.requestFullscreen()
  }
  useEffect(() => {
    if (!ready || !m) return
    const player = ref.current
    if (!player) return
    const change = (e: any) => set({ frame: Math.round(e.detail.frame / ratio) }),
      start = () => play(true),
      stop = () => play(false)
    player.addEventListener('frameupdate', change)
    player.addEventListener('play', start)
    player.addEventListener('pause', stop)
    if (player.getCurrentFrame() >= m.frames) jump(0)
    function key(e: KeyboardEvent) {
      if (typing(e) || e.isComposing || state().dialog || !pref.keys) return
      if (e.key === 'F11') {
        e.preventDefault()
        full()
      }
      if (e.key === 'Delete') remove()
      if (e.code === 'Space') {
        e.preventDefault()
        player?.toggle()
      }
      if (e.ctrlKey && ['z', 'y'].includes(e.key)) {
        e.preventDefault()
        undo(e.key === 'y')
      }
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft')
        jump((state().frame + (e.key === 'ArrowRight' ? 1 : -1)) / fps)
    }
    window.addEventListener('keydown', key)
    return () => {
      player.removeEventListener('frameupdate', change)
      player.removeEventListener('play', start)
      player.removeEventListener('pause', stop)
      window.removeEventListener('keydown', key)
    }
  }, [m, ready, p.id, ratio, pref.keys])
  if (!ready) return <div className="loading">正在打开本地工作室…</div>
  return (
    <>
      <Header full={full} />
      <main>
        <Rail />
        <Library m={m} jump={jump} />
        <Divider side="left" />
        <div className="work" ref={screen}>
          <div className="viewerTitle">
            <strong>视频预览</strong>
            <Icon
              title="独立预览窗口"
              action={() => {
                ref.current?.pause()
                run(() => call('preview', p, state().frame))
              }}
            >
              <Monitor />
            </Icon>
            <div className="grow" />
            <Choice
              v={light ? '流畅' : '高清'}
              options={['高清', '流畅']}
              on={(x) => quality(x === '流畅')}
            />
            <Icon title="安全区域" active={safe} action={() => outline(!safe)}>
              <SquareDashed />
            </Icon>
            <Choice
              v={scale}
              options={[1, 0.75, 0.5, 1.25, 1.5]}
              labels={['适应', '75%', '50%', '125%', '150%']}
              on={zoom}
            />
          </div>
          {m ? (
            <>
              <div className="viewport">
                <div
                  className="canvas"
                  style={{
                    width: 'min(100cqw, calc(100cqh * ' + p.video.width / p.video.height + '))',
                    aspectRatio: p.video.width + '/' + p.video.height,
                    transform: 'scale(' + scale + ')',
                  }}
                >
                  <Player
                    key={p.id}
                    ref={ref}
                    component={LifeKlineComposition}
                    inputProps={props}
                    durationInFrames={Math.ceil(m.frames * ratio)}
                    compositionWidth={Math.round(p.video.width * display)}
                    compositionHeight={Math.round(p.video.height * display)}
                    fps={rate}
                    style={{ width: '100%', height: '100%' }}
                    initialFrame={Math.floor(Math.min(m.frames - 1, state().frame) * ratio)}
                    initiallyMuted={mute}
                    clickToPlay={false}
                    numberOfSharedAudioTags={12}
                    acknowledgeRemotionLicense={false}
                  />
                  {safe && <div className="safe" />}
                </div>
              </div>
              <Transport
                m={m}
                jump={jump}
                playing={playing}
                toggle={() => ref.current?.toggle()}
                mute={mute}
                sound={() => {
                  if (mute) ref.current?.unmute()
                  else ref.current?.mute()
                  silence(!mute)
                }}
                full={full}
              />
            </>
          ) : (
            <div className="warning">
              <TriangleAlert />
              <strong>请调整项目配置</strong>
              {error}
              <button className="btn" onClick={() => undo()}>
                撤销上次修改
              </button>
            </div>
          )}
        </div>
        <Divider side="right" />
        <Inspector m={m} jump={jump} />
      </main>
      <Divider side="track" />
      {m ? <Timeline m={m} jump={jump} /> : <div className="warning">{error}</div>}
    </>
  )
}
function Transport({
  m,
  jump,
  playing,
  toggle,
  mute,
  sound,
  full,
}: {
  m: TimelineMapping
  jump: (n: number) => void
  playing: boolean
  toggle: () => void
  mute: boolean
  sound: () => void
  full: () => void
}) {
  const frame = use((s) => s.frame),
    p = use((s) => s.p),
    fps = p.video.fps,
    a = m.at(frame / fps)
  return (
    <>
      <div className="readout">
        <label title="跳转故事日期">
          <span>{a.date}</span>
          <input
            type="date"
            value={a.date}
            min={p.life.start}
            max={p.life.end}
            onClick={(e) => e.currentTarget.showPicker()}
            onChange={(e) => {
              if (e.target.value >= p.life.start && e.target.value <= p.life.end) jump(m.seek(e.target.value))
            }}
          />
        </label>
        {p.life.birth && (
          <>
            <i />
            {age(p.life.birth, a.date)} 岁
          </>
        )}
        <i />
        {metric(p)} <b style={{ color: hue(a.change) }}>{a.price.toFixed(2)}</b>
        <b style={{ color: hue(a.change) }}>{pct(a.change)}</b>
      </div>
      <div className="playerBar">
        <button
          title="按秒跳转"
          onClick={async () => {
            const v = await ask('视频时间（秒）', String(frame / fps))
            if (v && !isNaN(+v)) jump(+v)
          }}
        >
          <b>{tc(frame, fps)}</b>
          <span> / {tc(m.frames, fps)}</span>
        </button>
        <div className="transport">
          <Icon
            title="重新播放"
            action={() => {
              jump(0)
              if (!playing) toggle()
            }}
          >
            <RotateCcw />
          </Icon>
          <Icon title="上一帧" action={() => jump((frame - 1) / fps)}>
            <SkipBack />
          </Icon>
          <button className="play" title={playing ? '暂停' : '播放'} onClick={toggle}>
            {playing ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
          </button>
          <Icon title="下一帧" action={() => jump((frame + 1) / fps)}>
            <SkipForward />
          </Icon>
        </div>
        <div className="row">
          <Icon title="静音切换" action={sound}>
            {mute ? <VolumeX /> : <Volume2 />}
          </Icon>
          <Icon title="全屏预览" action={full}>
            <Maximize />
          </Icon>
        </div>
      </div>
    </>
  )
}
createRoot(document.getElementById('root')!).render(
  <ConfigProvider
    theme={{
      algorithm: theme.darkAlgorithm,
      token: { colorPrimary: '#31dfbf', colorBgElevated: '#202229', colorText: '#f4f5fa' },
    }}
  >
    {location.hash === '#preview' ? (
      <Detached />
    ) : (
      <>
        <Desktop>
          <Studio />
        </Desktop>
        <ExportDialog />
      </>
    )}
  </ConfigProvider>,
)
if (location.hash !== '#preview') run(boot)
