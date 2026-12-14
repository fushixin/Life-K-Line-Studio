import { contextBridge, ipcRenderer } from 'electron'
import type { Bridge } from '../ipc/types'
const bridge: Bridge = {
  invoke: (key, ...args) => ipcRenderer.invoke('studio', key, ...args),
  listen(cb) {
    const handle = (_: unknown, s: string) => cb(s)
    ipcRenderer.on('command', handle)
    return () => {
      ipcRenderer.removeListener('command', handle)
    }
  },
}
contextBridge.exposeInMainWorld('studio', bridge)
