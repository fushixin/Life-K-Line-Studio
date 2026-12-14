import { spawn } from 'node:child_process'
import assert from 'node:assert/strict'
for (const prod of [false, true]) {
  const PORT = prod ? '17957' : '17958'
  const child = spawn(process.execPath, ['--import', 'tsx', 'server/index.ts', ...(prod ? ['--prod'] : [])], {
    env: { ...process.env, PORT },
    windowsHide: true,
  })
  child.stderr.on('data', (d) => console.log(String(d)))
  try {
    await new Promise<void>((ok, fail) => {
      const timeout = setTimeout(() => fail(Error('启动超时')), 60000)
      child.stdout.on('data', (d) => {
        if (String(d).includes(PORT)) {
          clearTimeout(timeout)
          ok()
        }
      })
      child.on('exit', () => {
        clearTimeout(timeout)
        fail(Error('服务提前退出'))
      })
    })
    const base = 'http://127.0.0.1:' + PORT
    const index = await fetch(base)
    assert.ok(index.ok)
    assert.match(await index.text(), /Life K-Line Studio/)
    const api = await fetch(base + '/api/projects')
    assert.ok(Array.isArray(await api.json()))
    const blocked = await fetch(base + '/api/projects', { headers: { origin: 'https://invalid.example' } })
    assert.equal(blocked.status, 403)
    if (!prod) {
      const main = await fetch(base + '/src/main.tsx')
      assert.ok(main.ok)
      await main.text()
    }
    console.log(prod ? '生产服务' : '开发服务', '首页、本地 API 与跨站访问拒绝通过')
  } finally {
    child.kill()
  }
}
