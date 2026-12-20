import { createServer } from 'node:http'
import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { extname, resolve } from 'node:path'
import { signal } from './signal.mjs'
const root = fileURLToPath(new URL('../dist/', import.meta.url))
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
}

export function appServer() {
  const server = createServer(async (req, res) => {
    const path = req.url.split('?')[0]
    const reply = (n, s) => {
      res.writeHead(n, { 'Content-Type': 'text/plain' })
      res.end(s)
    }
    if (!['GET', 'HEAD'].includes(req.method)) return reply(405, 'GET and HEAD only')
    if (path === '/health') return reply(200, 'ok')
    let file
    if (path === '/' || path === '/index.html' || /^\/r\/[A-Z2-9]{6}\/?$/i.test(path)) file = 'index.html'
    else if (/^\/controller(?:\/(?:index\.html)?)?$/.test(path)) file = 'controller/index.html'
    else if (/^\/(?:assets\/)?[\w-]+\.[\w]+$/.test(path)) file = path.slice(1)
    if (!file || !mime[extname(file)]) return reply(404, 'Page not found')
    const full = resolve(root, file)
    try {
      const info = await stat(full)
      if (!info.isFile()) return reply(404, 'File not found')
      res.writeHead(200, {
        'Content-Type': mime[extname(file)],
        'Content-Length': info.size,
        'Cache-Control': file.startsWith('assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
        'X-Content-Type-Options': 'nosniff',
        'Referrer-Policy': 'no-referrer',
        'Permissions-Policy': 'accelerometer=(self), gyroscope=(self), magnetometer=(self)',
      })
      if (req.method === 'HEAD') res.end()
      else
        createReadStream(full)
          .on('error', () => res.destroy())
          .pipe(res)
    } catch {
      reply(404, 'Build assets with npm run build')
    }
  })
  signal(server)
  return server
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.PORT || 8080)
  appServer().listen(port, process.env.HOST || '127.0.0.1', () =>
    console.log('Rallyshift listening on port ' + port),
  )
}
