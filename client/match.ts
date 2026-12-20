import { Link, origin } from '../shared/link'
import { Game, type Frame, type Mode, type EventFn } from '../shared/game'
import { pose, clamp, type Pose } from '../shared/pose'
import { Phone } from './phone'
import { FACE_LIMIT } from '../shared/motion'

export function roomCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  return Array.from(crypto.getRandomValues(new Uint8Array(6)), (n) => alphabet[n % 32]).join('')
}
function validPose(p: any) {
  return (
    p &&
    Object.keys(pose()).every((k) =>
      k === 'left' ? typeof p[k] === 'boolean' : Number.isFinite(p[k]),
    ) &&
    Math.abs(p.x) <= 0.9 &&
    p.y >= 0.09 &&
    p.y <= 0.58 &&
    p.z >= 1.1 &&
    p.z <= 1.4 &&
    Math.abs(p.pitch) <= FACE_LIMIT &&
    Math.abs(p.yaw) <= FACE_LIMIT &&
    Math.abs(p.roll) <= 1
  )
}
export class Match {
  game: Game
  frame: Frame
  phone = new Phone()
  peer?: Link
  code: string
  share: string
  me: number
  pointer = pose()
  remote = pose()
  usingMouse = false
  paused = false
  remoteReady = false
  remotePause = false
  lastPeer = 0
  sent = 0
  seq = 0
  lastSeq = -1
  started = false
  effects: EventFn = () => {}
  constructor(mode: Mode, code = '', best = 3, level = 1) {
    this.game = new Game(mode, best, level)
    this.frame = this.game.f
    this.me = code ? 1 : 0
    this.code = code || roomCode()
    this.share = origin() + '/r/' + this.code
    if (mode === 'online') {
      const link = (this.peer = new Link('room-' + this.code, this.me))
      link.ondata = (m) => this.receive(m)
      link.onchange = () => {
        if (!link.joined) {
          this.remoteReady = false
          this.remotePause = false
          this.lastSeq = -1
          this.lastPeer = 0
        }
      }
    }
    this.phone.swing = () => {
      if (!this.usingMouse) this.flick()
    }
    this.game.emit = (kind, side, at, speed) => {
      this.output(kind, side, at, speed)
      this.peer?.send({ event: [kind, side, at, speed] })
    }
  }
  get ready() {
    return this.usingMouse || this.phone.ready
  }
  get other() {
    return (
      !this.peer || !!(this.peer.joined && this.remoteReady && performance.now() - this.lastPeer < 1700)
    )
  }
  get active() {
    return this.ready && this.other && !this.paused && !this.remotePause && (!this.me || this.started)
  }
  get pad() {
    return this.usingMouse ? this.pointer : this.phone.motion.p
  }
  output: EventFn = (kind, side, at, speed) => {
    const [x, y, z] = at
    this.effects(kind, side, this.me ? [-x, y, -z] : at, speed)
    if (!this.usingMouse && side === this.me) this.phone.link.send({ cue: kind })
  }
  flick() {
    if (!this.active) return
    if (this.me) this.peer?.send({ flick: true })
    else this.game.serve(0)
    this.effects('swing', this.me, [0, 0.2, 1], 4)
  }
  receive(m: any) {
    if (!m || typeof m !== 'object') return
    if (m.packet && m.seq > this.lastSeq) {
      this.lastSeq = m.seq
      this.lastPeer = performance.now()
      this.remoteReady = m.ready === true
      this.remotePause = m.paused === true
      if (this.me && m.frame?.pads?.length === 2) {
        this.frame = m.frame
        this.started = m.started === true
      } else if (!this.me && validPose(m.pad)) {
        this.remote = m.pad
        this.remote.power = clamp(m.pad.power, 0, 1)
        this.remote.vx = clamp(m.pad.vx, -4, 4)
        this.remote.vy = clamp(m.pad.vy, -4, 4)
      }
    }
    if (this.me && Array.isArray(m.event) && m.event.length === 4)
      this.output(m.event[0], m.event[1], m.event[2], m.event[3])
    if (!this.me && m.flick && this.active) this.game.serve(1)
  }
  step(dt: number, now = performance.now()) {
    if (this.active && !this.me) {
      this.started = true
      this.game.advance(dt, this.peer ? [this.pad, this.remote] : [this.pad])
    }
    if (this.peer && now - this.sent >= 1000 / 75) {
      this.sent = now
      const payload = this.me ? { pad: this.pad } : { frame: this.frame, started: this.started }
      this.peer.send(
        { packet: true, seq: ++this.seq, ready: this.ready, paused: this.paused, ...payload },
        true,
      )
    }
    if (this.usingMouse) this.pointer.power *= Math.exp(-dt * 7)
  }
  close() {
    this.peer?.close()
    this.phone.link.close()
  }
}
export function roomPath() {
  return location.pathname.match(/^\/r\/([A-Z2-9]{6})\/?$/i)?.[1].toUpperCase() || ''
}
