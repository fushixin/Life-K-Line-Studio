import { stories, metric, recap, storyStats, setKind, eventLabel } from '../stories'
import { storyKinds } from '../model'
import { useState } from 'react'
import {
  FolderOpen,
  SlidersHorizontal,
  ChartCandlestick,
  Flag,
  Images,
  Type,
  AudioLines,
  Sparkles,
  LayoutTemplate,
  Plus,
  Upload,
  Camera,
  ChevronRight,
  Music,
  Film,
} from 'lucide-react'
import { use, set, update, select, run, state } from '../store'
import { Projects } from './Desktop'
import { themes, cameras, effects, captions, indicators } from '../model'
import { accept, src, importMedia } from './media'
import { addStage, addEvent, hue, pct, insert, fields, Choice, Input, Field } from './controls'
import { type TimelineMapping } from '../engine'
const tabs = {
  项目: FolderOpen,
  基础: SlidersHorizontal,
  走势: ChartCandlestick,
  事件: Flag,
  素材: Images,
  字幕: Type,
  音频: AudioLines,
  镜头: Camera,
  特效: Sparkles,
  模板: LayoutTemplate,
}
export function Rail() {
  const tab = use((s) => s.tab)
  return (
    <nav>
      {Object.entries(tabs).map(([name, Glyph]) => (
        <button
          key={name}
          className={tab === name ? 'on' : ''}
          onClick={() => {
            set({ tab: name })
            const p = state().p
            const obj =
              name === '走势'
                ? p.segments
                : name === '事件'
                  ? p.events
                  : p.clips.filter((c) => c.kind === name)
            if (obj.length && !obj.some((i) => state().sel.includes(i.id))) select(obj[0].id)
          }}
        >
          <Glyph />
          {name}
        </button>
      ))}
    </nav>
  )
}
function Basic({ m, jump }: { m: TimelineMapping | null; jump: (seconds: number) => void }) {
  const p = use((s) => s.p),
    s = fields(p.settings, (d) => d.settings),
    l = fields(p.life, (d) => d.life),
    v = fields(p.video, (d) => d.video)
  const dates = (key: 'start' | 'end', label: string) => (
    <Field label={label}>
      <Input
        v={p.life[key]}
        type="date"
        on={(x) =>
          update((d) => {
            for (const a of d.segments) if (a[key] === d.life[key]) a[key] = x
            d.life[key] = x
          })
        }
      />
    </Field>
  )
  const profile = stories[p.settings.story],
    stats = m && storyStats(p, m)
  const back = p.assets.filter((a) => a.type === '图片')
  return (
    <>
      {fields(p, (d) => d).input('name', '项目名称')}
      <Field label="故事类型">
        <Choice v={p.settings.story} options={storyKinds} on={(kind) => update((d) => setKind(d, kind))} />
      </Field>
      <Field label="指数名称">
        <Input v={p.settings.metric} placeholder={metric(p)} on={(v) => s.change('metric', v)} />
      </Field>
      {s.input('customCategories', '补充事件分类（逗号分隔）')}
      {s.input('title', '视频标题')}
      {s.input('subtitle', '副标题')}
      {s.input('author', '作者')}
      {dates('start', profile.dates[0])}
      {dates('end', profile.dates[1])}
      {m && stats && (
        <div className="storySummary">
          <strong>
            {profile.dates[2]}　{stats.days} 天
          </strong>
          <br />
          峰值 {stats.peak.toFixed(2)}　最终值 {stats.last.toFixed(2)}
          <br />
          最大回撤 {(stats.dd * 100).toFixed(2)}%
          {p.outro.enabled && p.outro.template === recap && (
            <button className="btn wide" onClick={() => jump(m.duration - m.outro * 0.4)}>
              预览故事片尾
            </button>
          )}
        </div>
      )}
      <label className="toggle">
        显示年龄
        <input
          type="checkbox"
          checked={!!p.life.birth}
          onChange={(e) => l.change('birth', e.target.checked ? p.life.start : undefined)}
        />
      </label>
      {p.life.birth && l.input('birth', '出生日期', 'date')}
      <div className="pair">
        {l.input('initial', '初始指数')}
        {l.pick('period', 'K 线周期', ['日线', '周线', '月线', '季线', '年线', '自定义'])}
      </div>
      {p.life.period === '自定义' && l.input('days', '周期天数')}
      <div className="pair">
        {v.input('width', '宽度')}
        {v.input('height', '高度')}
        {v.pick('fps', '帧率', [24, 30, 60])}
        <Field label="时长">
          <Choice
            v={p.video.target === null ? '自动' : '指定'}
            options={['自动', '指定']}
            on={(x) => v.change('target', x === '自动' ? null : 45)}
          />
        </Field>
      </div>
      {p.video.target !== null && v.input('target', '目标秒数')}
      <div className="pair">
        {s.input('up', '上涨', 'color')}
        {s.input('down', '下跌', 'color')}
      </div>
      {s.input('background', '背景', 'color')}
      {s.pick(
        'backdrop',
        '背景图片',
        [undefined, ...back.map((a) => a.id)],
        ['纯色', ...back.map((a) => a.name)],
      )}
      {s.pick('font', '字体', ['Noto Sans SC', 'Microsoft YaHei', 'SimSun'])}
      <details>
        <summary>图表指标</summary>
        {indicators.map((i) => (
          <label className="toggle" key={i}>
            {i}
            <input
              type="checkbox"
              checked={p.settings.indicators.includes(i)}
              onChange={(e) =>
                s.change(
                  'indicators',
                  e.target.checked
                    ? [...p.settings.indicators, i]
                    : p.settings.indicators.filter((v) => v !== i),
                )
              }
            />
          </label>
        ))}
      </details>
      {(['intro', 'outro'] as const).map((k, i) => {
        const f = fields(p[k], (d) => d[k])
        return (
          <details key={k}>
            <summary>{i ? '片尾' : '片头'}</summary>
            {f.toggle('enabled', '启用')}
            {f.pick(
              'template',
              '模板',
              i
                ? [
                    recap,
                    '历史行情归档',
                    '新周期启动',
                    '人生版本升级',
                    '未完待续',
                    '全局走势回顾',
                    '自定义片尾',
                  ]
                : ['银幕序章', '人生行情启动', '历史行情回顾', '地球 Online'],
            )}
            {f.input('duration', '时长 (秒)')}
            {f.input('text', '文案')}
          </details>
        )
      })}
    </>
  )
}
function Spark({ values, color, id }: { values: number[]; color: string; id: string }) {
  const min = Math.min(...values),
    max = Math.max(...values)
  const pts = values
    .map((v, i) => (i * 80) / (values.length - 1) + ',' + (24 - (21 * (v - min)) / (max - min || 1)))
    .join(' ')
  return (
    <svg width="77" height="29" viewBox="0 0 80 29">
      <defs>
        <linearGradient id={'g' + id} x2="0" y2="1">
          <stop stopColor={color} stopOpacity=".32" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon points={'0,29 ' + pts + ' 80,29'} fill={'url(#g' + id + ')'} />
      <polyline points={pts} stroke={color} fill="none" strokeWidth="1.5" strokeLinejoin="round" />
    </svg>
  )
}
function MediaList({ audio }: { audio: boolean }) {
  const p = use((s) => s.p),
    sel = use((s) => s.sel),
    [sound, setSound] = useState(false)
  const [group, groupBy] = useState('全部')
  const items = p.assets.filter((i) =>
    audio ? i.type === '音乐' || i.type === '音效' : i.type === '图片' || i.type === '视频',
  )
  return (
    <>
      {audio && (
        <Choice v={sound ? '音效' : '音乐'} options={['音乐', '音效']} on={(v) => setSound(v === '音效')} />
      )}
      <Field label="素材分组">
        <Choice
          v={group}
          options={['全部', ...new Set(items.map((i) => i.group).filter(Boolean))]}
          on={groupBy}
        />
      </Field>
      <label
        className="drop"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault()
          run(() => importMedia(e.dataTransfer.files, sound))
        }}
      >
        <Upload />
        点击或拖入{audio ? (sound ? '音效' : '音乐') : '图片、视频'}
        <input
          hidden
          type="file"
          multiple
          accept={accept}
          onChange={(e) => {
            const files = Array.from(e.target.files || [])
            run(() => importMedia(files, sound))
            e.target.value = ''
          }}
        />
      </label>
      {items
        .filter((i) => group === '全部' || group === i.group)
        .map((a) => (
          <div
            key={a.id}
            draggable
            onDragStart={(e) => e.dataTransfer.setData('asset', a.id)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              const id = e.dataTransfer.getData('asset')
              if (id && id !== a.id)
                update((p) => {
                  const arr = p.assets,
                    i = arr.findIndex((x) => x.id === id),
                    j = arr.findIndex((x) => x.id === a.id)
                  if (i >= 0) arr.splice(j, 0, ...arr.splice(i, 1))
                })
            }}
            className={'item ' + (sel.includes(a.id) ? 'active' : '')}
            onClick={() => set({ sel: [a.id] })}
          >
            {a.type === '图片' ? (
              <img loading="lazy" src={src(a) + '?thumb=1'} />
            ) : audio ? (
              <Music />
            ) : (
              <Film />
            )}
            <div className="grow">
              <b>{a.name}</b>
              <small>{a.group || a.type}</small>
            </div>
            <button
              className="icon"
              title="插入时间轴"
              onClick={(e) => {
                e.stopPropagation()
                insert(a.type, a.type === '图片' ? '悬浮回忆' : '', a.id)
              }}
            >
              <Plus />
            </button>
          </div>
        ))}
    </>
  )
}
const labels: Record<string, string> = {
  走势: '走势区间',
  项目: '项目管理',
  基础: '基础配置',
  事件: '人生事件',
  素材: '媒体素材',
  字幕: '字幕模板',
  音频: '音频素材',
  镜头: '镜头运动',
  特效: '视觉特效',
  模板: '视觉模板',
}
export function Library({ m, jump }: { m: TimelineMapping | null; jump: (n: number) => void }) {
  const p = use((s) => s.p),
    tab = use((s) => s.tab),
    sel = use((s) => s.sel),
    s = fields(p.settings, (d) => d.settings)
  return (
    <aside className="library">
      <div className="title">
        {tab === '事件' ? eventLabel(p) : labels[tab]}
        {(tab === '走势' || tab === '事件') && (
          <button className="minor" onClick={tab === '走势' ? addStage : addEvent}>
            <Plus />
            添加
          </button>
        )}
      </div>
      <section key={tab}>
        {tab === '走势' ? (
          <>
            {[...p.segments]
              .sort((a, b) => a.start.localeCompare(b.start))
              .map((a, i) => {
                const data = m?.candles.filter((c) => c.segment === a.id) ?? [],
                  start = data[0]?.open || 1,
                  change = a.mode === '涨跌幅' ? a.change : (a.target / start - 1) * 100,
                  color = hue(change)
                const values = data
                  .filter((_, j) => j % Math.ceil(data.length / 46) === 0)
                  .map((c) => c.close)
                return (
                  <button
                    className={'stage ' + (sel.includes(a.id) ? 'active' : '')}
                    key={a.id}
                    onClick={() => {
                      select(a.id)
                      if (m) jump(m.starts[a.id] + m.durations[a.id] * 0.6)
                    }}
                  >
                    <div className="row">
                      <em>{String(i + 1).padStart(2, '0')}</em>
                      <strong>{a.name}</strong>
                      <b style={{ color }}>{pct(change)}</b>
                    </div>
                    <small>
                      {a.start.replaceAll('-', '.')} — {a.end.replaceAll('-', '.')}
                    </small>
                    <div className="row">
                      <span>{a.trend}</span>
                      <Spark values={values.length > 1 ? values : [0, change]} color={color} id={a.id} />
                    </div>
                  </button>
                )
              })}
            {m?.gaps.map((g) => (
              <p key={g}>{g} 已按横盘填充</p>
            ))}
            <button className="drop" onClick={addStage}>
              <Plus />
              添加走势区间
            </button>
          </>
        ) : tab === '事件' ? (
          p.events.map((e) => (
            <div
              key={e.id}
              className={'item ' + (sel.includes(e.id) ? 'active' : '')}
              onClick={() => {
                select(e.id)
                if (m) jump(m.starts[e.id] + 0.5)
              }}
            >
              <Flag />
              <div className="grow">
                <b>{e.title}</b>
                <small>
                  {e.date} · {e.importance}
                </small>
              </div>
              <ChevronRight />
            </div>
          ))
        ) : tab === '项目' ? (
          <Projects />
        ) : tab === '基础' ? (
          <Basic m={m} jump={jump} />
        ) : tab === '素材' || tab === '音频' ? (
          <MediaList audio={tab === '音频'} />
        ) : (
          <>
            {(tab === '镜头' || tab === '特效') && p.clips.some((c) => c.kind === tab) && (
              <>
                <h4>已编排{tab}</h4>
                {p.clips
                  .filter((c) => c.kind === tab)
                  .sort((a, b) => (m?.starts[a.id] ?? 0) - (m?.starts[b.id] ?? 0))
                  .map((c) => (
                    <button
                      key={c.id}
                      className={'item shotItem ' + (sel.includes(c.id) ? 'active' : '')}
                      onClick={() => {
                        select(c.id)
                        if (m) jump(m.starts[c.id] + c.duration * 0.5)
                      }}
                    >
                      <div className="grow">
                        <b>{c.name}</b>
                        <small>
                          {c.mode} · {c.duration.toFixed(2)} 秒
                        </small>
                      </div>
                      <ChevronRight />
                    </button>
                  ))}
                <h4>添加{tab}</h4>
              </>
            )}
            {tab === '特效' && (
              <>
                {s.pick('intensity', '全局强度', ['普通', '强化', '电影', '极致'])}
                {s.toggle('reduced', '低闪烁、低动态')}
              </>
            )}
            {(tab === '字幕' ? captions : tab === '镜头' ? cameras : tab === '特效' ? effects : themes).map(
              (v, i) => (
                <button
                  key={v}
                  className={'preset ' + (v === p.settings.theme ? 'active' : '')}
                  onClick={() => (tab === '模板' ? s.change('theme', v) : insert(tab, v))}
                >
                  <span>{String(i + 1).padStart(2, '0')}</span>
                  {v}
                  {tab === '模板' ? <ChevronRight /> : <Plus />}
                </button>
              ),
            )}
          </>
        )}
      </section>
    </aside>
  )
}
