import express from 'express'
import { storage } from './storage'
import { renders } from './render'
import path from 'node:path'
export function createApp(port: number) {
  const app = express(),
    base = 'http://127.0.0.1:' + port
  app.use((req, res, next) => {
    const origin = req.get('Origin')
    if (req.get('host') !== '127.0.0.1:' + port && req.get('host') !== 'localhost:' + port)
      return res.sendStatus(403)
    if (origin && origin !== base && origin !== 'http://localhost:' + port) {
      if (
        req.method === 'GET' &&
        req.path.startsWith('/api/media/') &&
        /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin)
      )
        res.setHeader('Access-Control-Allow-Origin', origin)
      else return res.sendStatus(403)
    }
    if (req.get('Sec-Fetch-Site') === 'cross-site' && !req.path.startsWith('/api/media/'))
      return res.sendStatus(403)
    next()
  })
  app.use('/api', express.json({ limit: '32mb' }), storage(), renders(base))
  app.use('/api', (_req, res) => {
    res.status(404).send('接口不存在')
  })
  app.use(((err, _req, res, _next) => {
    res.status(400).send(err.message)
  }) as express.ErrorRequestHandler)
  return app
}
if (process.argv[1]?.replaceAll('\\', '/').endsWith('server/index.ts')) {
  const port = Number(process.env.PORT || 5173),
    app = createApp(port)
  if (process.argv.includes('--prod')) app.use(express.static(path.resolve('dist')))
  else {
    const { createServer } = await import('vite')
    const vite = await createServer({
      server: {
        middlewareMode: true,
        hmr: false,
        fs: { deny: ['.studio', '**/.studio/**', '.env', '.env.*', '**/.git/**'] },
      },
    })
    app.use(vite.middlewares)
  }
  app.listen(port, '127.0.0.1', () => console.log('Life K-Line Studio http://127.0.0.1:' + port))
}
