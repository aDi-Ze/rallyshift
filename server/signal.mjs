import { WebSocketServer } from 'ws'
export function signal(server, paths = ['/signal']) {
  const rooms = new Map(),
    wss = new WebSocketServer({ noServer: true, maxPayload: 16384 })
  server.on('upgrade', (req, socket, head) => {
    if (!paths.includes(req.url.split('?')[0])) return
    wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws))
  })
  wss.on('connection', (ws) => {
    let room, slot, key
    const send = (s, data) => {
      if (s?.readyState === 1 && s.bufferedAmount < 256000) s.send(data)
    }
    const timeout = setTimeout(() => ws.close(4000, 'Join timed out'), 8000)
    ws.on('error', () => ws.terminate())
    ws.on('message', (data, binary) => {
      if (!room) {
        let j
        try {
          j = JSON.parse(data.toString())
        } catch {
          return ws.close(4000)
        }
        if (
          !j ||
          typeof j.key !== 'string' ||
          !/^(phone-[a-f0-9-]{36}|room-[A-Z2-9]{6})$/.test(j.key) ||
          ![0, 1].includes(j.slot) ||
          typeof j.id !== 'string' ||
          j.id.length > 64
        )
          return ws.close(4000)
        key = j.key
        slot = j.slot
        const pair = rooms.get(key) || []
        if (pair[slot] && pair[slot].id !== j.id && !key.startsWith('phone-'))
          return ws.close(4001, 'Seat already taken')
        clearTimeout(timeout)
        const old = pair[slot]
        room = pair
        ws.id = j.id
        room[slot] = ws
        rooms.set(key, room)
        old?.close(4002, 'Replaced')
        send(ws, '{"signal":"waiting"}')
        if (room[1 - slot]) for (const s of room) send(s, '{"signal":"peer"}')
      } else if (room[slot] === ws) send(room[1 - slot], binary ? data : data.toString())
    })
    ws.on('close', () => {
      clearTimeout(timeout)
      if (!room || room[slot] !== ws) return
      room[slot] = undefined
      if (room[1 - slot]) send(room[1 - slot], '{"signal":"left"}')
      else rooms.delete(key)
    })
    ws.alive = true
    ws.on('pong', () => (ws.alive = true))
  })
  const beat = setInterval(() => {
    for (const s of wss.clients) {
      if (!s.alive) s.terminate()
      else {
        s.alive = false
        s.ping()
      }
    }
  }, 12000)
  server.on('close', () => clearInterval(beat))
  return wss
}
