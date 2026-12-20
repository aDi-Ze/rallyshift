import { Quaternion } from 'three/src/math/Quaternion.js'
import { Euler } from 'three/src/math/Euler.js'
import { Vector3 } from 'three/src/math/Vector3.js'
import { pose, clamp } from './pose.ts'
const rad = Math.PI / 180
export const SWEEP = 0.15 // metres on either side of the calibrated center
export const FACE_LIMIT = Math.PI / 4
export function orientation(alpha: number, beta: number, gamma: number) {
  return new Quaternion().setFromEuler(new Euler(beta * rad, gamma * rad, alpha * rad, 'ZXY'))
}
// Milliseconds since page load, calibrated unit quaternion, linear acceleration in m/s², signed gain.
export function packet(q: Quaternion, a: Vector3, gain: number, t = performance.now(), slide?: number) {
  return new Float32Array([
    t,
    q.x,
    q.y,
    q.z,
    q.w,
    a.x,
    a.y,
    a.z,
    gain,
    ...(slide === undefined ? [] : [slide]),
  ]).buffer
}

// The optional guided packet is self-contained so a reconnect needs no profile handshake.
// Spans are positive radians. Rates are device yaw and pitch in degrees per second.
export type Spans = [number, number, number, number]
export const defaultSpans = (): Spans => [90 * rad, 90 * rad, 45 * rad, 45 * rad]
export function guidedPacket(
  q: Quaternion,
  a: Vector3,
  gain: number,
  spans: Spans,
  yawRate: number,
  pitchRate: number,
  probe = 0,
  t = performance.now(),
  slide?: number,
) {
  return new Float32Array([
    t,
    q.x,
    q.y,
    q.z,
    q.w,
    a.x,
    a.y,
    a.z,
    gain,
    ...spans,
    yawRate,
    pitchRate,
    probe,
    ...(slide === undefined ? [] : [slide]),
  ]).buffer
}

export function readPacket(data: ArrayBuffer) {
  if (![36, 40, 64, 68].includes(data.byteLength)) return
  const v = new Float32Array(data)
  if (!v.every(Number.isFinite) || Math.abs(Math.hypot(v[1], v[2], v[3], v[4]) - 1) > 0.01) return
  if (
    v.length >= 16 &&
    (v[9] < 0.55 ||
      v[9] > 2 ||
      v[10] < 0.55 ||
      v[10] > 2 ||
      v[11] < 0.25 ||
      v[11] > 1.1 ||
      v[12] < 0.25 ||
      v[12] > 1.1 ||
      !Number.isInteger(v[15]) ||
      v[15] < 0)
  )
    return
  return v
}
export class Motion {
  p = pose()
  q = new Quaternion()
  last = -1
  lastSwing = -1000
  reach = 0
  sample(data: ArrayBuffer) {
    const v = readPacket(data)
    return v ? this.apply(v) : false
  }
  apply(v: Float32Array) {
    if (v[0] <= this.last) return false
    const dt = clamp((v[0] - this.last) / 1000, 0.004, 0.05)
    this.last = v[0]
    this.q.slerp(new Quaternion().fromArray(v, 1).normalize(), 1 - Math.exp(-dt * 108))
    // Neutral phone is flat, screen up, top edge pointing down the table.
    const e = new Euler().setFromQuaternion(this.q, 'ZXY'),
      p = this.p,
      gain = clamp(Math.abs(v[8]), 0.4, 2)
    const a = new Vector3().fromArray(v, 5).applyQuaternion(this.q).clampLength(0, 45)
    const strength = a.length(),
      decay = Math.exp(-dt * 10)
    p.vx = clamp(p.vx * decay + a.x * dt * 3, -4, 4)
    p.vy = clamp(p.vy * decay + a.z * dt * 3, -4, 4)
    p.power = clamp(Math.max(p.power * decay, (strength - 1.4) / 17), 0, 1)
    this.reach = clamp(this.reach * decay + Math.max(0, a.y) * dt * 0.18, 0, 0.23)
    p.left = v[8] < 0
    p.yaw = clamp(e.z, -FACE_LIMIT, FACE_LIMIT)
    p.pitch = clamp(e.x, -FACE_LIMIT, FACE_LIMIT)
    p.roll = clamp(e.y, -1, 1)
    const slide = v.length === 10 || v.length === 17 ? clamp(v[v.length - 1] / SWEEP, -1, 1) : 0
    p.x = clamp((slide * 0.89 - e.z * 1.34) * gain, -0.89, 0.89)
    p.y = clamp(0.228 + e.x * 0.63 * gain, 0.105, 0.57)
    p.z = 1.36 - this.reach
    let wristFlick = false
    if (v.length >= 16) {
      // Preserve the game's hitbox and face limits, scaling each side independently.
      const turn = clamp(e.z / (e.z < 0 ? v[9] : v[10]), -1, 1)
      const tilt = clamp(e.x / (e.x < 0 ? v[11] : v[12]), -1, 1)
      p.yaw = turn * FACE_LIMIT
      p.pitch = tilt * FACE_LIMIT
      p.x = clamp((slide - turn) * gain, -1, 1) * 0.89
      p.y = 0.228 + clamp(tilt * gain, -1, 1) * (tilt < 0 ? 0.123 : 0.342)
      // A wrist turn adds tangential velocity even without much linear acceleration.
      const wx = clamp(v[14], -900, 900) * rad
      const wz = clamp(v[13], -900, 900) * rad
      p.vx = clamp(p.vx - 0.28 * wz * (1 - decay), -4, 4)
      p.vy = clamp(p.vy + 0.28 * wx * (1 - decay), -4, 4)
      p.power = Math.max(p.power, clamp((Math.hypot(wx, wz) - 1.2) / 6, 0, 1))
      wristFlick = wx < -4.2
    }
    // Sliding into position before a serve should not launch the ball.
    const sideways = (v.length === 10 || v.length === 17) && Math.abs(a.x) > strength * 0.88
    if (((strength > 5.4 && !sideways) || wristFlick) && v[0] - this.lastSwing > 420) {
      this.lastSwing = v[0]
      return true
    }
    return false
  }
}
