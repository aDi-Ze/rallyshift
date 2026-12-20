import { createServer } from 'node:http'
import { signal } from '../server/signal.mjs'

// Vercel dispatches only the signaling endpoint and its health check here.
const server = createServer((_, res) => {
  res.writeHead(200, { 'Content-Type': 'text/plain', 'Cache-Control': 'no-store' })
  res.end('ok')
})
signal(server, ['/signal', '/api/signal'])
export default server
