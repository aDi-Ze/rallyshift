export const origin = () => {
  const u = new URL(location.origin)
  if (import.meta.env.VITE_LAN && ['localhost', '127.0.0.1'].includes(u.hostname))
    u.hostname = import.meta.env.VITE_LAN
  return u.origin
}
export class Link {
  ws?: WebSocket
  pc?: RTCPeerConnection
  fast?: RTCDataChannel
  control?: RTCDataChannel
  state = 'Connecting'
  ping = 0
  joined = false
  closed = false
  key: string
  slot: number
  id: string
  started = 0
  timer: number
  ondata: (data: any) => void = () => {}
  onchange = () => {}
  constructor(key: string, slot: number) {
    this.key = key
    this.slot = slot
    const name = key + slot
    this.id = sessionStorage.getItem(name) || crypto.randomUUID()
    sessionStorage.setItem(name, this.id)
    this.connect()
    this.timer = window.setInterval(() => {
      if (!this.joined) return
      this.send({ ping: performance.now() })
      if (this.state === 'Negotiating' && performance.now() - this.started > 4500)
        this.status('WebRTC unavailable · WS relay')
    }, 1000)
  }
  status(s: string) {
    this.state = s
    this.onchange()
  }
  connect() {
    if (this.closed) return
    const ws = (this.ws = new WebSocket(
      import.meta.env.VITE_SIGNAL || location.origin.replace(/^http/, 'ws') + '/signal',
    ))
    ws.binaryType = 'arraybuffer'
    ws.onopen = () => ws.send(JSON.stringify({ key: this.key, slot: this.slot, id: this.id }))
    ws.onmessage = async (e) => {
      if (e.data instanceof ArrayBuffer) return this.ondata(e.data)
      let msg
      try {
        msg = JSON.parse(e.data)
      } catch {
        return
      }
      if (!msg?.signal) return this.receive(e.data)
      try {
        switch (msg.signal) {
          case 'waiting':
            this.status('Waiting')
            break
          case 'left':
            this.reset()
            this.status('Disconnected')
            break
          case 'peer':
            this.reset()
            this.joined = true
            this.started = performance.now()
            this.status('Negotiating')
            await this.negotiate()
            break
          case 'sdp': {
            const pc = this.pc!
            await pc.setRemoteDescription(msg.sdp)
            if (msg.sdp.type === 'offer') {
              await pc.setLocalDescription(await pc.createAnswer())
              this.signal({ signal: 'sdp', sdp: pc.localDescription })
            }
            break
          }
          case 'ice':
            await this.pc?.addIceCandidate(msg.ice)
            break
        }
      } catch {
        this.status('WebRTC unavailable · WS relay')
      }
    }
    ws.onclose = (e) => {
      this.reset()
      if (this.closed) return
      if (e.code === 4001 || e.code === 4002 || e.code === 4000) {
        this.status(e.reason || 'Invalid pairing')
        return
      }
      this.status('Reconnecting')
      window.setTimeout(() => this.connect(), 1200)
    }
  }
  signal(obj: object) {
    if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(obj))
  }
  async negotiate() {
    const iceServers = import.meta.env.VITE_ICE
      ? JSON.parse(import.meta.env.VITE_ICE)
      : [{ urls: 'stun:stun.l.google.com:19302' }]
    const pc = (this.pc = new RTCPeerConnection({ iceServers }))
    pc.onicecandidate = (e) => {
      if (e.candidate && pc === this.pc) this.signal({ signal: 'ice', ice: e.candidate })
    }
    pc.onconnectionstatechange = () => {
      if (pc === this.pc && ['failed', 'disconnected'].includes(pc.connectionState)) {
        this.fast?.close()
        this.control?.close()
        this.status('WebRTC unavailable · WS relay')
      }
    }
    const attach = (ch: RTCDataChannel) => {
      if (ch.label === 'fast') this.fast = ch
      else this.control = ch
      ch.binaryType = 'arraybuffer'
      ch.onmessage = (e) => {
        if (this.pc === pc) this.receive(e.data)
      }
      ch.onopen = () => {
        if (this.pc === pc && this.fast?.readyState === 'open' && this.control?.readyState === 'open')
          this.status('WebRTC')
      }
      ch.onclose = () => {
        if (this.pc === pc) this.status('WebRTC unavailable · WS relay')
      }
    }
    pc.ondatachannel = (e) => attach(e.channel)
    if (this.slot === 0) {
      attach(pc.createDataChannel('fast', { ordered: false, maxRetransmits: 0 }))
      attach(pc.createDataChannel('control'))
      await pc.setLocalDescription(await pc.createOffer())
      this.signal({ signal: 'sdp', sdp: pc.localDescription })
    }
  }
  receive(data: string | ArrayBuffer) {
    if (typeof data !== 'string') return this.ondata(data)
    let m
    try {
      m = JSON.parse(data)
    } catch {
      return
    }
    if (m?.ping !== undefined) this.send({ pong: m.ping })
    else if (m?.pong !== undefined) this.ping = Math.round(performance.now() - m.pong)
    else this.ondata(m)
  }
  send(m: object, fast = m instanceof ArrayBuffer) {
    if (!this.joined) return
    const data = m instanceof ArrayBuffer ? m : JSON.stringify(m)
    const ch = fast ? this.fast : this.control
    if (ch?.readyState === 'open') {
      if (!fast || ch.bufferedAmount < 32768) {
        if (typeof data === 'string') ch.send(data)
        else ch.send(data)
      }
    } else if (this.ws?.readyState === 1 && (!fast || this.ws.bufferedAmount < 32768)) this.ws.send(data)
  }
  reset() {
    this.joined = false
    this.ping = 0
    const pc = this.pc
    this.pc = undefined
    this.fast = undefined
    this.control = undefined
    pc?.close()
  }
  close() {
    this.closed = true
    clearInterval(this.timer)
    this.reset()
    this.ws?.close()
  }
}
