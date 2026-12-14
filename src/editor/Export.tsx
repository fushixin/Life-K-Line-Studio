import { Modal, Progress } from 'antd'
import { useState, useEffect } from 'react'
import { use, state, set, update, run } from '../store'
import { call } from '../storage'
import { Input, Choice, Field, fields } from './controls'
import type { Job } from '../../electron/ipc/types'
import { check } from '../engine'
export function ExportDialog() {
  const p = use((s) => s.p),
    open = use((s) => s.dialog === 'export'),
    show = use((s) => s.dialog === 'jobs'),
    index = use((s) => s.index),
    [jobs, jobSet] = useState<Job[]>([]),
    [pending, busy] = useState(false),
    [opts, write] = useState({
      filename: 'Life-K-Line',

      bitrate: 0,
      audioBitrate: 192,
      crf: 18,
      mode: '完整 MP4',
    })
  const v = fields(p.video, (d) => d.video),
    { error, map } = check(p)
  useEffect(() => {
    if (!show) return
    const load = () => run(async () => jobSet(await call('jobs')))
    load()
    const t = setInterval(load, 700)
    return () => clearInterval(t)
  }, [show])
  const start = () =>
    run(async () => {
      busy(true)
      try {
        await call('enqueue', p, {
          ...opts,
          quick: opts.mode === '快速测试',
          frame: opts.mode === '当前帧 PNG' ? state().frame : undefined,
        })
        set({ dialog: 'jobs' })
      } finally {
        busy(false)
      }
    })
  if (show)
    return (
      <Modal open title="渲染队列" width={730} footer={null} onCancel={() => set({ dialog: '' })}>
        <section style={{ maxHeight: '62vh' }}>
          {!jobs.length && <p>暂无任务</p>}
          {jobs.map((j) => {
            const elapsed = ((j.ended || Date.now()) - j.started) / 1000
            const task = (a: 'play' | 'show' | 'cancel' | 'retry') => run(() => call('task', j.id, a))
            return (
              <div
                key={j.id}
                className="export"
                style={{ borderBottom: '1px solid #363b43', paddingBlock: 16 }}
              >
                <div className="row">
                  <img width={80} height={45} style={{ objectFit: 'cover' }} src={j.cover} />
                  <div className="grow">
                    <b>{j.name}</b>
                    <small>
                      {j.size}　{j.fps} FPS　{j.codec}
                    </small>
                  </div>
                  {
                    {
                      done: '已完成',
                      canceling: '正在取消',
                      canceled: '已取消',
                      running: '渲染中',
                      failed: '失败',
                      queued: '排队中',
                    }[j.status]
                  }
                  {['queued', 'running'].includes(j.status) && (
                    <button className="btn" onClick={() => task('cancel')}>
                      取消渲染
                    </button>
                  )}
                  {['failed', 'canceled'].includes(j.status) && (
                    <button className="btn" onClick={() => task('retry')}>
                      重试
                    </button>
                  )}
                  {j.status === 'done' && (
                    <>
                      <button className="btn" onClick={() => task('play')}>
                        打开成品
                      </button>
                      <button className="btn" onClick={() => task('show')}>
                        定位文件
                      </button>
                    </>
                  )}
                </div>
                <Progress
                  percent={Math.floor(j.progress * 100)}
                  strokeColor="#30d8ba"
                  status={j.status === 'failed' ? 'exception' : undefined}
                />
                <small>
                  {j.done} / {j.frames} 帧　已用 {j.started ? Math.floor(elapsed) : 0} 秒　
                  {!j.ended && j.progress > 0
                    ? '预计剩余 ' + Math.round(elapsed * (1 / j.progress - 1)) + ' 秒'
                    : ''}
                </small>
                <pre>{j.path}</pre>
                <details open={j.status === 'failed'}>
                  <summary>任务日志</summary>
                  <pre>{j.log.join('\\n')}</pre>
                </details>
              </div>
            )
          })}
        </section>
        {state().ready && (
          <button className="primary wide" onClick={() => set({ dialog: 'export' })}>
            添加当前项目
          </button>
        )}
      </Modal>
    )
  return (
    <Modal open={open} onCancel={() => set({ dialog: '' })} title="导出视频" footer={null} width={565}>
      <div className="export">
        <div className="pair">
          <Field label="文件名">
            <Input v={opts.filename} on={(x) => write({ ...opts, filename: x })} />
          </Field>
          <Field label="导出位置">
            <button
              className="btn"
              title={index?.folders.exports}
              onClick={() => set({ dialog: 'settings' })}
            >
              更改目录
            </button>
          </Field>
          <Field label="导出模式">
            <Choice
              v={opts.mode}
              options={['完整 MP4', '快速测试', '当前帧 PNG']}
              on={(x) => write({ ...opts, mode: x })}
            />
          </Field>
          <Field label="分辨率（短边）">
            <Choice
              v={Math.min(p.video.width, p.video.height)}
              options={[720, 1080, 1440, 2160, 0].map(
                (i) =>
                  i ||
                  (![720, 1080, 1440, 2160].includes(Math.min(p.video.width, p.video.height))
                    ? Math.min(p.video.width, p.video.height)
                    : 0),
              )}
              labels={['720P', '1080P', '2K', '4K', '自定义（下方输入）']}
              on={(x) => {
                if (x)
                  update((d) => {
                    const k = x / Math.min(d.video.width, d.video.height)
                    d.video.width = Math.round((k * d.video.width) / 2) * 2
                    d.video.height = Math.round((k * d.video.height) / 2) * 2
                  })
              }}
            />
          </Field>
          {v.input('width', '宽度 px')}
          {v.input('height', '高度 px')}
          {v.pick('fps', '帧率', [24, 30, 60])}
          <Field label="视频码率 Mbps · 0 按质量">
            <Input
              type="number"
              min={0}
              max={200}
              v={opts.bitrate}
              on={(x) => write({ ...opts, bitrate: x })}
            />
          </Field>
          <Field label="质量 CRF · 越小越清晰">
            <Input type="number" v={opts.crf} min={10} max={35} on={(x) => write({ ...opts, crf: x })} />
          </Field>
          <Field label="音频码率 kbps">
            <Choice
              v={opts.audioBitrate}
              options={[96, 128, 192, 256, 320]}
              on={(x) => write({ ...opts, audioBitrate: x })}
            />
          </Field>
        </div>
        <p>
          {error ||
            (map?.duration.toFixed(2) ?? 0) +
              ' 秒 · ' +
              (opts.mode === '快速测试'
                ? '长边 640 px · 24 FPS'
                : opts.mode === '当前帧 PNG'
                  ? 'PNG'
                  : 'H.264 + AAC')}
        </p>
        <small>{index?.folders.exports}</small>
        <button onClick={start} disabled={!!error || pending} className="primary wide">
          开始导出
        </button>
      </div>
    </Modal>
  )
}
