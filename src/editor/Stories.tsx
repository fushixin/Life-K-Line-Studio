import { useState } from 'react'
import { Modal } from 'antd'
import { storyKinds, today, type StoryKind } from '../model'
import { stories, loveDemo, type StoryInput } from '../stories'
import { create, set } from '../store'
function initial(kind: StoryKind): StoryInput {
  const end = today(),
    life = kind === '人生'
  return {
    kind,
    name: life ? '未命名项目' : stories[kind].title,
    start: kind === '爱情' ? loveDemo.start : end.slice(0, 4) + '-01-01',
    end: kind === '爱情' ? loveDemo.end : end,
    metric: stories[kind].metric,
    script: !life && kind !== '自定义',
  }
}
export function StoryShape({ profile }: { profile: (typeof stories)[StoryKind] }) {
  const { initial, chapters, accent } = profile,
    values = [initial, ...chapters.map((a) => a[1])],
    lo = Math.min(...values),
    hi = Math.max(...values)
  return (
    <svg viewBox="0 0 80 32" aria-hidden="true">
      <polyline
        points={values
          .map((v, i) => [3 + (i * 74) / chapters.length, 28 - (24 * (v - lo)) / (hi - lo)].join(','))
          .join(' ')}
        fill="none"
        stroke={accent}
        strokeWidth={2.2}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  )
}
export function StoryDialog() {
  const [draft, write] = useState(() => initial('人生')),
    [media, include] = useState(true),
    [music, setMusic] = useState(true),
    [error, report] = useState(''),
    [busy, wait] = useState(false)
  const profile = stories[draft.kind]
  const change = (patch: Partial<StoryInput>) => {
    report('')
    write({ ...draft, ...patch })
  }
  function choose(kind: StoryKind) {
    if (kind === draft.kind) return
    const defaults = initial(draft.kind),
      next = initial(kind)
    if (draft.name !== defaults.name) next.name = draft.name
    if (draft.metric !== defaults.metric) next.metric = draft.metric
    if (draft.start !== defaults.start || draft.end !== defaults.end) {
      next.start = draft.start
      next.end = draft.end
    }
    change(next)
  }
  async function submit() {
    if (!draft.name.trim()) return report('请填写项目名称')
    if (!draft.start || !draft.end || draft.start > draft.end) return report('请检查起止日期')
    wait(true)
    try {
      await create({ ...draft, media, music })
    } catch (e) {
      report((e as Error).message)
    } finally {
      wait(false)
    }
  }
  return (
    <Modal
      open
      centered
      width={740}
      title="新建项目"
      okText="创建项目"
      cancelText="取消"
      onOk={submit}
      confirmLoading={busy}
      onCancel={() => !busy && set({ dialog: '' })}
    >
      <div className="storyWizard">
        <div className="kinds">
          {storyKinds.map((kind) => (
            <button
              key={kind}
              aria-pressed={kind === draft.kind}
              style={
                draft.kind === kind
                  ? { borderColor: profile.accent, color: profile.accent, background: profile.accent + '10' }
                  : {}
              }
              onClick={() => choose(kind)}
            >
              <StoryShape profile={stories[kind]} />
              {kind}
            </button>
          ))}
        </div>
        <div className="storyFields">
          <label>
            项目名称
            <input
              autoFocus
              maxLength={70}
              value={draft.name}
              onChange={(e) => change({ name: e.target.value })}
            />
          </label>
          <label>
            指数名称
            <input
              value={draft.metric}
              maxLength={14}
              list="metrics"
              placeholder={profile.metric}
              onChange={(e) => change({ metric: e.target.value })}
            />
          </label>
          <datalist id="metrics">
            {[profile.metric, ...(draft.kind === '爱情' ? ['爱意指数', '幸福指数', '亲密程度'] : [])].map(
              (x) => (
                <option key={x} value={x} />
              ),
            )}
          </datalist>
          <label>
            {profile.dates[0]}
            <input type="date" value={draft.start} onChange={(e) => change({ start: e.target.value })} />
          </label>
          <label>
            {profile.dates[1]}
            <input type="date" value={draft.end} onChange={(e) => change({ end: e.target.value })} />
          </label>
        </div>
        <div className="storyOptions">
          <label>
            <input
              type="checkbox"
              checked={draft.script}
              onChange={(e) => change({ script: e.target.checked })}
            />
            使用 {profile.chapters.length} 阶段脚本
          </label>
          <label>
            <input
              type="checkbox"
              disabled={!draft.script}
              checked={draft.script && media}
              onChange={(e) => include(e.target.checked)}
            />
            附带示例图片和音效
          </label>
          <label>
            <input type="checkbox" checked={music} onChange={(e) => setMusic(e.target.checked)} />
            使用默认背景音乐
          </label>
        </div>
        <div className="storyHint" style={{ borderLeftColor: profile.accent }}>
          {draft.script ? (
            <>
              <strong>{profile.theme}　·　45 秒</strong>
              <br />
              {profile.chapters.map((c) => c[0]).join(' → ')}
            </>
          ) : (
            <>自由创作　·　从一个横盘区间开始，再添加自己的走势、事件和回忆。</>
          )}
        </div>
        {error && (
          <div role="alert" style={{ color: '#ff8f91' }}>
            {error}
          </div>
        )}
      </div>
    </Modal>
  )
}
