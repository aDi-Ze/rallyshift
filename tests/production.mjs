import assert from 'node:assert/strict'
import { once } from 'node:events'
import { appServer } from '../server/start.mjs'
import signalEndpoint from '../api/signal.js'
const server = appServer().listen(0, '127.0.0.1')
await once(server, 'listening')
const base = 'http://127.0.0.1:' + server.address().port
try {
  for (const path of ['/', '/controller/', '/r/A23BC4', '/health', '/hall.png', '/arena.png']) {
    const r = await fetch(base + path)
    assert.equal(r.status, 200, path)
    if (r.headers.get('content-type').startsWith('text/html')) {
      const html = await r.text()
      for (const [, asset] of html.matchAll(/(?:src|href)="(\/[^"]+)"/g)) {
        assert.equal((await fetch(base + asset, { method: 'HEAD' })).status, 200, asset)
      }
    } else await r.body.cancel()
  }
  for (const path of ['/server/start.mjs', '/.certs/ca.json', '/r/anything', '/assets/%2e%2e/secret'])
    assert.equal((await fetch(base + path)).status, 404)
  await testRelay(base, ['/signal', '/signal'])
  signalEndpoint.listen(0, '127.0.0.1')
  await once(signalEndpoint, 'listening')
  try {
    const endpoint = 'http://127.0.0.1:' + signalEndpoint.address().port
    assert.equal(await (await fetch(endpoint + '/api/signal')).text(), 'ok')
    await testRelay(endpoint, ['/signal', '/api/signal'])
  } finally {
    signalEndpoint.close()
  }
  console.log('Production routes, assets, file restrictions and both binary relays passed')
  process.env.TEST_URL = base
  await import('./ui.mjs')
} finally {
  server.close()
}

async function testRelay(origin, paths) {
  const pair = paths.map((path) => new WebSocket(origin.replace('http', 'ws') + path))
  try {
    await Promise.all(pair.map((s) => once(s, 'open')))
    const ready = pair.map(
      (s) =>
        new Promise(
          (resolve) =>
            (s.onmessage = (e) => {
              if (JSON.parse(e.data).signal === 'peer') resolve()
            }),
        ),
    )
    pair.forEach((s, slot) => s.send(JSON.stringify({ key: 'room-A23BC4', id: String(slot), slot })))
    await Promise.all(ready)
    for (const s of pair) s.onmessage = null
    pair[1].binaryType = 'arraybuffer'
    const message = once(pair[1], 'message')
    pair[0].send(new Uint8Array([7, 5, 9]))
    assert.deepEqual([...new Uint8Array((await message)[0].data)], [7, 5, 9])
  } finally {
    pair.forEach((s) => s.close())
  }
}
