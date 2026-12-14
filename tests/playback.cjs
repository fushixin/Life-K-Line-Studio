// Isolated HTML video playback check. No Remotion or editor code is loaded.
const { app, BrowserWindow } = require('electron')
const { pathToFileURL } = require('node:url')
const fs = require('node:fs')
const path = require('node:path')
fs.mkdirSync('.verification', { recursive: true })
const root = fs.mkdtempSync(path.resolve('.verification/playback-'))
app.setPath('userData', root)
app
  .whenReady()
  .then(async () => {
    const win = new BrowserWindow({
      show: false,
      webPreferences: {
        sandbox: true,
        nodeIntegration: false,
        contextIsolation: true,
        backgroundThrottling: false,
      },
    })
    const cinema = process.argv.indexOf('--cinema')
    const kinds = ['人生', '友情', '亲情', '事业', '情绪']
    const subset = process.argv.slice(cinema + 1)
    const names =
      cinema !== -1
        ? kinds.filter((k) => !subset.length || subset.includes(k)).map((k) => k + '故事-1080p60')
        : process.argv.includes('--story')
          ? ['Love-Story-1080p60']
          : ['Desktop-Full', 'Portable-HD']
    if (!names.length) throw Error('没有匹配的示例')
    for (const name of names) {
      const video = pathToFileURL(path.resolve('output', name + '.mp4')).href
      const html = path.join(root, 'play.html')
      fs.writeFileSync(html, '<!doctype html><video muted controls src="' + video + '"></video>')
      await win.loadFile(html)
      const result = await win.webContents.executeJavaScript(`(async()=>{
 const video=document.querySelector('video')
 const ended=new Promise((resolve,reject)=>{video.onended=resolve;video.onerror=()=>reject(Error(video.error.message));setTimeout(()=>reject(Error('timeout')),100000)})
 await video.play()
 await ended
 return {duration:video.duration,width:video.videoWidth,height:video.videoHeight,frames:video.getVideoPlaybackQuality().totalVideoFrames,ended:video.ended}
 })()`)
      console.log(name, result)
      const story = name.endsWith('-1080p60')
      if (
        result.width !== 1920 ||
        result.height !== 1080 ||
        !result.ended ||
        result.frames < (story ? 2699 : 100)
      )
        throw Error('playback')
    }
    app.quit()
  })
  .catch((e) => {
    console.error(e)
    app.exit(1)
  })
