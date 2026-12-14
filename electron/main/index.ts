import { previewMedia } from '../services/media'
import { app, BrowserWindow, protocol, ipcMain, Menu, dialog, screen, shell, session } from 'electron'
import fs from 'node:fs/promises'
import { mkdirSync } from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { z } from 'zod'
import { Library, key, work, data, log, resource, headlessTest } from '../services/library'
import { validFile } from '../services/archive'
import { Queue } from '../services/queue'
import { prefs, type Actions, type Folders } from '../ipc/types'
const portable = process.env.PORTABLE_EXECUTABLE_DIR
if (portable) {
  const dir = path.join(portable, 'LifeKLineStudio-Data')
  mkdirSync(dir, { recursive: true })
  app.setPath('userData', dir)
}
app.setAppUserModelId('studio.lifekline.desktop')
protocol.registerSchemesAsPrivileged([
  {
    scheme: 'lk-media',
    privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, corsEnabled: true },
  },
])
const primary = app.requestSingleInstanceLock()
if (!primary) app.exit(0)
const lib = new Library()
const queue = new Queue(lib)
if (!lib.settings.gpu) app.disableHardwareAcceleration()
app.commandLine.appendSwitch('disk-cache-dir', path.join(lib.folders.cache, 'LifeKLine-cache'))
app.commandLine.appendSwitch('disk-cache-size', String(lib.settings.cacheMB * 1024 ** 2))
const icon = app.isPackaged ? resource('icons', 'icon.ico') : path.resolve('resources/icons/icon.ico')
const index = pathToFileURL(path.resolve(__dirname, '../renderer/index.html')).href
const ui = (!app.isPackaged && process.env.ELECTRON_RENDERER_URL) || index
let main: BrowserWindow,
  preview: BrowserWindow | undefined,
  monitor: ReturnType<Actions['monitor']> = null
let dirty = false,
  closing = false
const emit = (s: string) => main.webContents.send('command', s)
function windowFor(isPreview = false) {
  const area = screen.getPrimaryDisplay().workArea
  const remembered = lib.get<Electron.Rectangle>('app', 'bounds')
  const visible =
    remembered &&
    screen
      .getAllDisplays()
      .some(
        ({ workArea: r }) =>
          remembered.x + 100 >= r.x &&
          remembered.x < r.x + r.width - 100 &&
          remembered.y >= r.y &&
          remembered.y < r.y + r.height - 32,
      )
  const bounds = isPreview
    ? { width: 960, height: 600 }
    : visible
      ? remembered
      : { width: Math.min(1600, area.width), height: Math.min(1000, area.height) }
  const win = new BrowserWindow({
    ...bounds,
    minWidth: isPreview ? 480 : 1280,
    minHeight: isPreview ? 320 : 800,
    frame: isPreview,
    show: false,
    icon,
    backgroundColor: '#101116',
    autoHideMenuBar: true,
    title: '人生 K 线创作工作室',
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.cjs'),
      sandbox: true,
      nodeIntegration: false,
      contextIsolation: true,
      webSecurity: true,
      backgroundThrottling: !isPreview,
    },
  })
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  win.webContents.on('will-navigate', (e) => e.preventDefault())
  win.webContents.on('will-attach-webview', (e) => e.preventDefault())
  win.webContents.on('render-process-gone', (_, details) => log('页面退出 ' + details.reason))
  if (headlessTest) win.webContents.setAudioMuted(true)
  else win.once('ready-to-show', () => win.show())
  void win.loadURL(ui + (isPreview ? '#preview' : '')).catch((e) => log(String(e)))
  return win
}
const api: Actions = {
  index: () => lib.index(),
  create: (p, source) => lib.create(p, z.enum(['copy', 'empty', 'sample']).parse(source)),
  open: (mode, id) =>
    lib.open(z.enum(['file', 'recent', 'backup', 'template', 'draft', 'pending']).parse(mode), id),
  save: (p, mode) => lib.save(p, z.enum(['save', 'as', 'draft', 'template']).parse(mode)),
  forget: (id, kind) => lib.drop(z.enum(['draft', 'recent', 'template']).parse(kind), key.parse(id)),
  async upload(id, name, bytes) {
    if (
      !lib.paths.has(key.parse(id)) ||
      typeof name !== 'string' ||
      !validFile.test(name) ||
      !(bytes instanceof Uint8Array) ||
      bytes.byteLength > 512 * 1024 ** 2 ||
      !bytes.length
    )
      throw Error('素材格式或大小不符')
    await fs.writeFile(work(id, name), bytes, { flag: 'wx' })
  },
  settings(s) {
    lib.settings = prefs.parse(s)
    lib.put('app', 'settings', lib.settings)
  },
  async directory(k: keyof Folders) {
    z.enum(['projects', 'exports', 'temporary', 'cache']).parse(k)
    const r = await dialog.showOpenDialog(main, {
      properties: ['openDirectory', 'createDirectory'],
      defaultPath: lib.folders[k],
    })
    if (!r.canceled) {
      lib.folders[k] = r.filePaths[0]
      lib.put('app', 'folders', lib.folders)
    }
    return lib.folders[k]
  },
  dirty(v) {
    dirty = z.boolean().parse(v)
  },
  async window(action) {
    switch (action) {
      case 'minimize':
        main.minimize()
        break
      case 'maximize':
        if (main.isMaximized()) main.unmaximize()
        else main.maximize()
        break
      case 'full':
        main.setFullScreen(!main.isFullScreen())
        break
      case 'close':
        main.close()
        break
      case 'logs':
        await shell.openPath(data('logs'))
        break
      case 'clear':
        await session.defaultSession.clearCache()
        break
      default:
        throw Error('无效操作')
    }
  },
  preview(raw, frame) {
    const p = lib.current(raw)
    monitor = { p, frame: z.number().int().nonnegative().parse(frame) }
    if (!preview) {
      preview = windowFor(true)
      preview.on('closed', () => {
        preview = undefined
        monitor = null
      })
    } else {
      preview.webContents.send('command', 'refresh')
      preview.focus()
    }
  },
  monitor: () => monitor,
  enqueue: (p, c) => queue.enqueue(p, c),
  jobs: () => queue.list(),
  task: (id, a) => queue.task(id, z.enum(['play', 'show', 'cancel', 'retry']).parse(a)),
}
let writes = Promise.resolve<unknown>(undefined)
ipcMain.handle('studio', async (e, action: string, ...args: unknown[]) => {
  const frame = e.senderFrame
  if (
    !frame ||
    frame !== e.sender.mainFrame ||
    !(e.sender === main.webContents || (e.sender === preview?.webContents && action === 'monitor')) ||
    typeof action !== 'string' ||
    !Object.hasOwn(api, action)
  )
    throw Error('拒绝未知请求')
  const handler = api[action as keyof Actions] as (...a: unknown[]) => unknown
  try {
    if (action === 'save') {
      writes = writes.catch(() => {}).then(() => handler(...args))
      return await writes
    }
    return await handler(...args)
  } catch (e) {
    log(action + ' ' + String(e))
    throw e
  }
})
const pending = (argv: string[]) => argv.find((s) => path.isAbsolute(s) && /\.lkproj$/i.test(s)) || ''
if (primary) {
  lib.pending = pending(process.argv)
  app.on('second-instance', (_, argv) => {
    const filename = pending(argv)
    if (filename) {
      lib.pending = filename
      if (main) emit('pending')
    }
    if (main) {
      main.restore()
      main.show()
      main.focus()
    }
  })
  app.on('open-file', (e, file) => {
    e.preventDefault()
    lib.pending = file
    if (main) emit('pending')
  })
  app
    .whenReady()
    .then(() => {
      session.defaultSession.setPermissionRequestHandler((_w, _p, cb) => cb(false))
      protocol.handle('lk-media', async (req) => {
        const u = new URL(req.url),
          [, scope, kind, id, name] = u.pathname.split('/')
        if (
          u.host !== 'local' ||
          scope !== 'api' ||
          kind !== 'media' ||
          !lib.paths.has(id) ||
          !name ||
          !validFile.test(name)
        )
          return new Response(null, { status: 404 })
        return previewMedia(work(id, name), req)
      })
      if (app.isPackaged)
        session.defaultSession.webRequest.onHeadersReceived((details, cb) =>
          cb({
            responseHeaders: {
              ...details.responseHeaders,
              'Content-Security-Policy': [
                "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' lk-media: data: blob:; media-src lk-media: blob: data:; connect-src 'self' lk-media: blob:; font-src 'self' data:; object-src 'none'; frame-src 'none'",
              ],
            },
          }),
        )
      Menu.setApplicationMenu(
        Menu.buildFromTemplate([
          {
            label: '项目',
            submenu: [
              { label: '新建', click: () => emit('new') },
              { label: '打开', click: () => emit('open') },
              { label: '保存', click: () => emit('save') },
              { label: '导出', click: () => emit('export') },
              { role: 'quit' },
            ],
          },
          {
            label: '编辑',
            submenu: [{ role: 'copy' }, { role: 'paste' }, { role: 'cut' }, { role: 'selectAll' }],
          },
          {
            label: '窗口',
            submenu: [{ label: '全屏窗口', click: () => api.window('full') }, { role: 'minimize' }],
          },
        ]),
      )
      main = windowFor()
      main.on('close', (e) => {
        if (closing) return
        if (dirty) {
          const result = dialog.showMessageBoxSync(main, {
            type: 'question',
            message: '项目尚未保存',
            buttons: ['保存并关闭', '放弃更改', '返回编辑'],
            cancelId: 2,
          })
          if (result !== 1) {
            e.preventDefault()
            if (result === 0) emit('saveClose')
            return
          }
        }
        if (queue.running) {
          e.preventDefault()
          if (
            dialog.showMessageBoxSync(main, {
              message: '有任务正在导出',
              buttons: ['继续编辑', '最小化并后台渲染'],
            }) === 1
          )
            main.minimize()
          return
        }
        closing = true
        lib.put('app', 'bounds', main.getNormalBounds())
        preview?.close()
      })
      log('启动 ' + app.getVersion())
    })
    .catch((e) => {
      log(String(e))
      app.exit(1)
    })
  app.on('window-all-closed', () => app.quit())
}
